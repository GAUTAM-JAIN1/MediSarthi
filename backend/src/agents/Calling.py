import os
import re
import json
import asyncio
import base64
import time
import threading
import subprocess
import requests
import websockets

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket
from fastapi.responses import PlainTextResponse
from twilio.rest import Client
import uvicorn

from agents.Calling_Ai import (
    _is_filler_noise,
    _is_hold_backchannel,
    decide_call_turn,
    summarize_conversation,
)
from agents.speech_to_text import connect_assemblyai, send_audio
from agents.text_to_speech import text_to_speech

load_dotenv()

# ── Internal mini-app (runs on port 8001, separate from main FastAPI on 8080) ──
# Twilio needs a public WebSocket URL for real-time audio streaming.
# This mini-app provides /twiml (TwiML webhook) and /media (WebSocket) endpoints.
# main.py's /call/schedule starts it in a background thread via start_call().
_call_app = FastAPI()

_twilio_client = None


def _get_twilio_client():
    global _twilio_client
    sid = os.getenv("TWILIO_ACCOUNT_SID")
    token = os.getenv("TWILIO_AUTH_TOKEN")
    if not sid or not token:
        raise RuntimeError("Twilio credentials are not set")
    if _twilio_client is None:
        _twilio_client = Client(sid, token)
    return _twilio_client

# Shared call data — set by start_call() before the call is made.
# Thread-safe enough for single-call-at-a-time use case.
_CURRENT_CALL = {
    "disease": "General Checkup",
    "doctor": "Any Doctor",
    "slot": "Any Available Time",
    "patient_name": "",
    "reason": "",
}

# ── NEW: shared call status, polled by GET /call/status in main.py ───────────
# state: idle | dialing | in_call | awaiting_user | completed | failed
_CALL_STATUS = {
    "state": "idle",
    "to_number": None,
    "summary": None,
    "transcript": [],
    "error": None,
    "pending_question": None,
    "pending_options": [],
    "pending_deadline": None,
    "owner_user_id": None,
}
_status_lock = threading.Lock()
_USER_DECISION_EVENT = threading.Event()
_USER_DECISION_TEXT = None
_HOLD_WAIT_SECONDS = 25


def _set_status(**kwargs):
    with _status_lock:
        _CALL_STATUS.update(kwargs)


def get_call_status() -> dict:
    """Read-only public snapshot of the current/last call's status."""
    with _status_lock:
        return {k: v for k, v in _CALL_STATUS.items() if k != "owner_user_id"}


def submit_user_decision(decision: str, user_id: str | None = None) -> dict:
    """Deliver patient confirmation from /call/respond while AI holds the call."""
    global _USER_DECISION_TEXT
    clean = decision.strip()
    with _status_lock:
        if _CALL_STATUS.get("state") != "awaiting_user":
            raise ValueError("Koi live confirmation pending nahi hai.")
        owner = _CALL_STATUS.get("owner_user_id")
        if owner and user_id and owner != user_id:
            raise PermissionError("Yeh active call kisi aur user ki hai.")
        _USER_DECISION_TEXT = clean
        _CALL_STATUS["state"] = "in_call"
        _CALL_STATUS["pending_question"] = None
        _CALL_STATUS["pending_options"] = []
        _CALL_STATUS["pending_deadline"] = None
        _USER_DECISION_EVENT.set()
    return {"status": "received", "decision": clean}


CALL_PORT = 8001  # Separate from main API (8080) — Twilio needs its own port

# Absolute path to the REAL ngrok binary (installed via apt in the Dockerfile
# at /usr/bin/ngrok). We deliberately do NOT call plain "ngrok" here — under
# `uv run`, .venv/bin is ahead of /usr/bin on PATH, and pyngrok (a transitive
# dependency) installs its own wrapper script also named "ngrok" in
# .venv/bin/. That wrapper tries to download the real binary at runtime and
# times out inside the container. Using the absolute path removes the
# ambiguity entirely. Falls back to "ngrok" (bare command) if the apt install
# location doesn't exist — e.g. when running this file outside Docker.
NGROK_BIN = "/usr/local/bin/ngrok" if os.path.exists("/usr/local/bin/ngrok") else "ngrok"


def _start_ngrok(port: int) -> str | None:
    """
    Launches ngrok via subprocess, waits for it to start, then fetches the
    public HTTPS URL from ngrok's local API (127.0.0.1:4040).
    Returns the URL string, or None on failure.

    NOTE: --request-header-add "ngrok-skip-browser-warning:true" is required
    on ngrok's free tier — without it, ngrok injects an HTML interstitial
    warning page on the FIRST request from any new client (including Twilio's
    webhook POST to /twiml). Twilio can't parse that HTML as TwiML, so it
    silently drops the call before your <Say> greeting ever plays.

    FIX (this version):
    - Passes --authtoken explicitly on the command line instead of relying
      only on the NGROK_AUTHTOKEN env var — more reliable across ngrok
      versions / container env-loading timing.
    - Captures ngrok's own stdout/stderr via a pipe. If ngrok exits early
      (auth failure, port conflict, etc.) we now print ngrok's REAL error
      instead of just a generic "fetch failed" guess.
    - More polling attempts (10 instead of 6) in case ngrok's local API is
      just slow to come up inside the container.
    """
    # Kill any leftover ngrok from a previous call
    import platform
    _kill_cmd = "taskkill /IM ngrok.exe /F" if platform.system() == "Windows" else "pkill -f ngrok"
    subprocess.run(
        _kill_cmd,
        shell=True,
        stderr=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
    )
    time.sleep(1)  # let the OS release port 4040 / 8001 after kill

    authtoken = os.getenv("NGROK_AUTHTOKEN", "")
    cmd = [
        NGROK_BIN, "http", str(port),
        "--request-header-add", "ngrok-skip-browser-warning:true",
    ]
    if authtoken:
        cmd += ["--authtoken", authtoken]

    proc = subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    print(f"[Calling] ngrok starting on port {port}...")

    time.sleep(3)

    # If ngrok already crashed (bad auth, port in use, etc.), say why instead
    # of silently polling for 9+ seconds and giving a useless generic error.
    if proc.poll() is not None:
        output = proc.stdout.read() if proc.stdout else ""
        print(f"[Calling] ngrok exited early (code {proc.returncode}):\n{output}")
        return None

    for attempt in range(10):
        try:
            resp = requests.get("http://127.0.0.1:4040/api/tunnels", timeout=3)
            tunnels = resp.json().get("tunnels", [])
            if tunnels:
                url = tunnels[0]["public_url"]
                if url.startswith("http://"):
                    url = url.replace("http://", "https://")
                return url
        except Exception:
            pass
        time.sleep(1)

    print("[Calling] ngrok URL fetch failed after 10 attempts — dumping process output below:")
    try:
        proc.terminate()
        output = proc.stdout.read() if proc.stdout else ""
        print(output or "(no output captured)")
    except Exception:
        pass
    return None


@_call_app.post("/twiml", response_class=PlainTextResponse)
async def twiml_webhook():
    """
    Twilio calls this URL right after connecting. Returns TwiML that greets
    the clinic receptionist and opens a media stream back to /media.
    """
    ngrok_url = os.environ.get("_MEDISARTHI_NGROK_URL", "")
    ws_host = ngrok_url.replace("https://", "").replace("http://", "")

    patient_ref = _CURRENT_CALL["patient_name"] or "a patient"
    greeting = (
        f"Hello, I am calling on behalf of {patient_ref} "
        f"to schedule a doctor's appointment."
    )

    return f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">{greeting}</Say>
  <Connect>
    <Stream url="wss://{ws_host}/media" />
  </Connect>
</Response>""".strip()


@_call_app.websocket("/media")
async def media_stream(websocket: WebSocket):
    """
    Real-time bidirectional audio bridge:
      Twilio (phone) ──mulaw/8kHz──> AssemblyAI (transcription)
        AssemblyAI transcript ──> Gemini (decide reply)
          Gemini reply ──> Deepgram TTS ──> Twilio (phone)
    """
    await websocket.accept()
    print("[Calling] Twilio media stream connected.")
    _set_status(state="in_call")

    ws_aai = await connect_assemblyai()
    stream_sid = None
    history = []
    stream_closed = False

    async def _speak_text(text_out: str):
        if stream_closed or not text_out or not text_out.strip():
            return
        audio_bytes = await asyncio.to_thread(text_to_speech, text_out)
        if audio_bytes and stream_sid and not stream_closed:
            payload = base64.b64encode(audio_bytes).decode("utf-8")
            await websocket.send_text(json.dumps({
                "event": "media",
                "streamSid": stream_sid,
                "media": {"payload": payload},
            }))

    def _record_line(line: str):
        nonlocal history
        history.append(line)
        if len(history) > 20:
            history = history[-15:]
        _set_status(transcript=list(history))

    _turn_queue: asyncio.Queue = asyncio.Queue()

    def _is_hold_ack_or_noise(text: str) -> bool:
        low = re.sub(r"[^\w\s]", "", (text or "").lower()).strip()
        if _is_filler_noise(text) or _is_hold_backchannel(text):
            return True
        return low in {
            "okay", "ok", "alright", "sure", "yes", "fine",
            "take your time", "no problem", "no worries", "thank you", "thanks",
        }

    def _is_hold_checkin(text: str) -> bool:
        low = re.sub(r"[^\w\s]", "", (text or "").lower()).strip()
        return low in {"hello", "are you there", "can you hear me", "tell me", "yes go ahead"}

    async def _pump_aai_turns():
        while not stream_closed:
            try:
                raw = await ws_aai.recv()
                msg = json.loads(raw)
                if msg.get("type") == "Turn" and msg.get("end_of_turn"):
                    transcript = msg.get("transcript", "").strip()
                    if not transcript or _is_filler_noise(transcript):
                        continue
                    await _turn_queue.put(transcript)
            except Exception as e:
                if not stream_closed:
                    print(f"[Calling] AssemblyAI reader stopped: {e}")
                break

    async def _wait_user_decision_draining_turns() -> bool:
        wait_task = asyncio.create_task(
            asyncio.to_thread(_USER_DECISION_EVENT.wait, _HOLD_WAIT_SECONDS)
        )
        reassured = False
        try:
            while not wait_task.done() and not stream_closed:
                get_task = asyncio.create_task(_turn_queue.get())
                done, _ = await asyncio.wait(
                    {wait_task, get_task},
                    return_when=asyncio.FIRST_COMPLETED,
                )
                if get_task in done:
                    held_text = get_task.result()
                    if _is_hold_ack_or_noise(held_text):
                        continue
                    if _is_hold_checkin(held_text):
                        if not reassured:
                            reassured = True
                            hold_ping = "Still checking with the patient, just a few more seconds please."
                            _record_line(f"AI: {hold_ping}")
                            await _speak_text(hold_ping)
                        continue
                    print(f"[Calling] Receptionist (during hold): {held_text}")
                    _record_line(f"Receptionist: {held_text}")
                else:
                    get_task.cancel()
                    try:
                        await get_task
                    except asyncio.CancelledError:
                        pass

            # Drain any already-queued filler turns from during the hold
            while not _turn_queue.empty():
                try:
                    leftover = _turn_queue.get_nowait()
                except asyncio.QueueEmpty:
                    break
                if not _is_hold_ack_or_noise(leftover) and not _is_hold_checkin(leftover):
                    print(f"[Calling] Receptionist (during hold): {leftover}")
                    _record_line(f"Receptionist: {leftover}")

            return wait_task.result() if wait_task.done() else False
        finally:
            if not wait_task.done():
                wait_task.cancel()

    async def _listen_transcripts():
        nonlocal stream_sid, history
        global _USER_DECISION_TEXT
        while not stream_closed:
            try:
                transcript = await _turn_queue.get()
                if stream_closed or not transcript:
                    continue

                print(f"[Calling] Receptionist: {transcript}")
                _record_line(f"Receptionist: {transcript}")

                turn = await asyncio.to_thread(
                    decide_call_turn,
                    transcript_text=transcript,
                    conversation_history=list(history),
                    disease=_CURRENT_CALL["disease"],
                    doctor_name=_CURRENT_CALL["doctor"],
                    slot=_CURRENT_CALL["slot"],
                    patient_name=_CURRENT_CALL["patient_name"],
                    reason=_CURRENT_CALL["reason"],
                )
                action = turn.get("action")
                if action == "noop":
                    continue

                reply = (turn.get("reply") or "").strip() or "Sorry, could you please repeat that?"
                print(f"[Calling] AI ({action}): {reply}")
                _record_line(f"AI: {reply}")
                await _speak_text(reply)

                if action == "ask_patient" and not stream_closed:
                    with _status_lock:
                        _USER_DECISION_EVENT.clear()
                        _USER_DECISION_TEXT = None
                    deadline = time.time() + _HOLD_WAIT_SECONDS
                    _set_status(
                        state="awaiting_user",
                        pending_question=turn.get("question") or f"Clinic asked: {transcript}",
                        pending_options=turn.get("options") or [],
                        pending_deadline=deadline,
                        transcript=list(history),
                    )

                    got_reply = await _wait_user_decision_draining_turns()
                    with _status_lock:
                        decision_text = _USER_DECISION_TEXT
                        _USER_DECISION_TEXT = None
                        _USER_DECISION_EVENT.clear()

                    if stream_closed:
                        break

                    _set_status(
                        state="in_call",
                        pending_question=None,
                        pending_options=[],
                        pending_deadline=None,
                    )

                    if got_reply and decision_text:
                        print(f"[Calling] Patient decision: {decision_text}")
                        _record_line(f"Patient: {decision_text}")
                        followup = await asyncio.to_thread(
                            decide_call_turn,
                            transcript_text=transcript,
                            conversation_history=list(history),
                            disease=_CURRENT_CALL["disease"],
                            doctor_name=_CURRENT_CALL["doctor"],
                            slot=_CURRENT_CALL["slot"],
                            patient_name=_CURRENT_CALL["patient_name"],
                            reason=_CURRENT_CALL["reason"],
                            user_decision=decision_text,
                        )
                        follow_reply = (followup.get("reply") or "").strip() or decision_text
                        print(f"[Calling] AI (followup): {follow_reply}")
                        _record_line(f"AI: {follow_reply}")
                        await _speak_text(follow_reply)
                    else:
                        timeout_msg = "I couldn't reach the patient right now to confirm that option. We'll call back shortly, thank you and goodbye!"
                        print(f"[Calling] AI (hold timeout): {timeout_msg}")
                        _record_line(f"AI: {timeout_msg}")
                        await _speak_text(timeout_msg)

            except asyncio.CancelledError:
                break
            except Exception as e:
                print(f"[Calling] Transcript listener error: {e}")
                break

    pumper = asyncio.create_task(_pump_aai_turns())
    listener = asyncio.create_task(_listen_transcripts())
    audio_buffer = bytearray()
    MIN_CHUNK = 1000  # bytes — batch audio before sending to AssemblyAI

    try:
        async for raw_msg in websocket.iter_text():
            msg = json.loads(raw_msg)
            event = msg.get("event")

            if event == "start":
                stream_sid = msg["start"]["streamSid"]
                print(f"[Calling] Stream SID: {stream_sid}")

            elif event == "media":
                chunk = base64.b64decode(msg["media"]["payload"])
                audio_buffer.extend(chunk)
                if len(audio_buffer) >= MIN_CHUNK:
                    await send_audio(ws_aai, bytes(audio_buffer))
                    audio_buffer.clear()

            elif event == "stop":
                print("[Calling] Stream ended by Twilio.")
                break

    finally:
        stream_closed = True
        _USER_DECISION_EVENT.set()
        summary = await asyncio.to_thread(summarize_conversation, list(history))
        print(f"[Calling] Call summary:\n{summary}")
        _set_status(
            state="completed",
            summary=summary,
            transcript=list(history),
            pending_question=None,
            pending_options=[],
            pending_deadline=None,
        )
        pumper.cancel()
        listener.cancel()
        try:
            await ws_aai.close()
        except Exception:
            pass
        try:
            await websocket.close()
        except Exception:
            pass


def _trigger_call(to_number: str, ngrok_url: str):
    """
    Waits for the mini-server to be ready, then places the Twilio call.
    Runs in a daemon thread so it doesn't block uvicorn's startup.
    """
    time.sleep(4)  # Let uvicorn finish starting
    print(f"[Calling] Placing call to {to_number}...")
    try:
        client = _get_twilio_client()
        call = client.calls.create(
            to=to_number,
            from_=os.getenv("TWILIO_PHONE_NUMBER"),
            url=f"{ngrok_url}/twiml",
        )
        print(f"[Calling] Call placed — SID: {call.sid}")
    except Exception as e:
        print(f"[Calling] Failed to place call: {e}")
        _set_status(state="failed", error=f"Twilio call place nahi ho saka: {e}")


def start_call(
    number: str,
    disease: str,
    doctor_name: str,
    availability: str,
    patient_name: str = "",
    reason: str = "",
    owner_user_id: str | None = None,
):
    """
    Entry point called by main.py's /call/schedule endpoint (in a thread).
    1. Resets shared call status for this new call.
    2. Starts ngrok tunnel.
    3. Sets shared call data.
    4. Launches the Twilio call in another thread.
    5. Starts the mini uvicorn server (blocks this thread until the call ends).
    """
    global _USER_DECISION_TEXT
    with _status_lock:
        _USER_DECISION_TEXT = None
        _USER_DECISION_EVENT.clear()

    _set_status(
        state="dialing",
        to_number=number,
        summary=None,
        transcript=[],
        error=None,
        pending_question=None,
        pending_options=[],
        pending_deadline=None,
        owner_user_id=owner_user_id,
    )

    ngrok_url = _start_ngrok(CALL_PORT)
    if not ngrok_url:
        print("[Calling] Cannot start call — ngrok failed.")
        _set_status(
            state="failed",
            error="ngrok tunnel start nahi ho saka — ngrok installed/PATH mein hai check karo.",
        )
        return

    print(f"[Calling] ngrok tunnel: {ngrok_url}")
    os.environ["_MEDISARTHI_NGROK_URL"] = ngrok_url

    # Store call context
    _CURRENT_CALL["disease"] = disease
    _CURRENT_CALL["doctor"] = doctor_name
    _CURRENT_CALL["slot"] = availability
    _CURRENT_CALL["patient_name"] = patient_name
    _CURRENT_CALL["reason"] = reason

    # Place the actual Twilio call after server starts
    threading.Thread(
        target=_trigger_call,
        args=(number, ngrok_url),
        daemon=True,
    ).start()

    # Block this thread running the mini-server (call ends → server can stop)
    uvicorn.run(_call_app, host="127.0.0.1", port=CALL_PORT, log_level="warning")