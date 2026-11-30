import json
import os
import re
from typing import Optional
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

_client = None


def _get_groq_client():
    global _client
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY is not set")
    if _client is None:
        _client = Groq(api_key=api_key)
    return _client

# meta-llama/llama-4-scout-17b-16e-instruct was Groq-deprecated (announced
# 17 June 2026). Switched to openai/gpt-oss-120b — Groq's own recommended
# general-purpose replacement. Unlike buying_agent.py, this file never
# handles images (pure text call-transcript reasoning), so the text-only
# gpt-oss-120b is the right fit here — no need for a multimodal model.
GROQ_MODEL = "openai/gpt-oss-120b"


def _groq(prompt: str, max_tokens: int = 350, json_mode: bool = False) -> str:
    """Call Groq gpt-oss-120b with low reasoning overhead so short replies don't truncate."""
    client = _get_groq_client()
    kwargs = {
        "model": GROQ_MODEL,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.45 if json_mode else 0.5,
        "max_tokens": max_tokens,
        "reasoning_effort": "low",
    }
    if json_mode:
        kwargs["response_format"] = {"type": "json_object"}
    response = client.chat.completions.create(**kwargs)
    content = response.choices[0].message.content or ""
    return content.strip()


_FILLER_WORDS = frozenset({
    "uh", "uhh", "um", "umm", "er", "erm", "ah", "eh", "oh",
    "hm", "hmm", "hmmm", "mm", "mhm", "uhhuh",
})
_HOLD_BACKCHANNEL_RE = re.compile(
    r"^(?:hold on|one second|one moment|just a second|just a moment|wait(?: a (?:second|moment|minute))?|let me check(?: that| it| please)?|checking|give me a (?:second|minute|moment))$",
    re.IGNORECASE,
)
_REFUSAL_RE = re.compile(
    r"\b(no|nope|nahi|not available|unavailable|closed|busy|full|sorry|can't|cannot|impossible|booked out|no slots?|nothing)\b",
    re.IGNORECASE,
)
_NEGATED_AVAIL_RE = re.compile(
    r"\b(?:not|nothing|none|no\s+(?:slots?|appointments?|doctors?|one|time))\b(?:\s+\w+){0,2}\s+\b(?:open|available|free)\b",
    re.IGNORECASE,
)
_POSITIVE_OFFER_CUE_RE = re.compile(
    r"\b(?:instead|open|how about|what about|we have|can do|could do|can offer|available at|free at|alternate|alternative|other doctor|another doctor|other time|another time|other slot|earlier|later|next available)\b",
    re.IGNORECASE,
)
_TIME_OR_DAY_RE = re.compile(
    r"\b(?:\d{1,2}(?::\d{2})?\s*(?:am|pm)|tomorrow|morning|afternoon|evening|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b",
    re.IGNORECASE,
)
_DR_MENTION_RE = re.compile(r"\bdr\.?\s+([a-z]+)\b", re.IGNORECASE)
_ASK_TIME_RE = re.compile(
    r"\b(?:preferred time|time slot|what time|which time|which slot|when do you want)\b",
    re.IGNORECASE,
)
_ASK_DOCTOR_RE = re.compile(
    r"\b(?:doctor preference|which doctor|preferred doctor|any doctor)\b",
    re.IGNORECASE,
)
_ASK_REASON_RE = re.compile(
    r"\b(?:what reason|for what|purpose of|what problem|what symptom|why do you need|for what are you booking)\b",
    re.IGNORECASE,
)
_ASK_NAME_RE = re.compile(
    r"\b(?:patient'?s? name|your name|full name|who is the patient)\b",
    re.IGNORECASE,
)
_PROMPT_SPEAK_RE = re.compile(
    r"^(?:tell me|go ahead|yes|hello|speaking)[.?!,\s]*$",
    re.IGNORECASE,
)


def _is_filler_noise(text: str) -> bool:
    """True for pure hesitation turns like 'Uh,' or 'Um...' with no real words."""
    words = re.sub(r"[^\w\s]", "", (text or "").lower()).split()
    if not words:
        return True
    return len(words) <= 3 and all(w in _FILLER_WORDS for w in words)


def _is_hold_backchannel(text: str) -> bool:
    """True when the receptionist asks caller to wait while checking their schedule."""
    norm = re.sub(r"[^\w\s]", "", (text or "").lower()).strip()
    norm = re.sub(r"^(?:okay|ok|alright|sure|yes|uh|um)\s+", "", norm).strip()
    return bool(norm and _HOLD_BACKCHANNEL_RE.match(norm))


def _has_positive_alternative(
    text: str, requested_slot: str = "", requested_doctor: str = ""
) -> bool:
    """True when receptionist appears to offer a concrete alternative time/date/doctor."""
    t = (text or "").strip()
    if not t:
        return False
    scrubbed = _NEGATED_AVAIL_RE.sub("", t)
    if _POSITIVE_OFFER_CUE_RE.search(scrubbed):
        return True

    req_doc_words = {
        w for w in re.sub(r"[^\w\s]", "", (requested_doctor or "").lower()).split()
        if w not in {"dr", "doctor", "any", "available"}
    }
    for m in _DR_MENTION_RE.finditer(t):
        doc_token = m.group(1).lower()
        if doc_token and doc_token not in req_doc_words:
            # Make sure that other doctor isn't also negated nearby
            tail = t[m.end():m.end() + 28].lower()
            if not re.search(r"\b(not available|unavailable|busy|out|absent|off)\b", tail):
                return True

    req_slot_low = (requested_slot or "").lower()
    for m in _TIME_OR_DAY_RE.finditer(t):
        tok = re.sub(r"\s+", " ", m.group(0).lower()).strip()
        if tok and tok not in re.sub(r"\s+", " ", req_slot_low):
            tail = t[m.end():m.end() + 28].lower()
            head = t[max(0, m.start() - 20):m.start()].lower()
            if not re.search(r"\b(not|no|unavailable|busy|full|closed)\b", head + " " + tail):
                return True
    return False


def _is_refusal_without_alternative(
    text: str, requested_slot: str = "", requested_doctor: str = ""
) -> bool:
    """True when receptionist gives a plain refusal without offering an alternative."""
    t = (text or "").strip()
    if not t or _has_positive_alternative(t, requested_slot, requested_doctor):
        return False
    return bool(_REFUSAL_RE.search(t))


def _count_trailing_refusals(
    conversation_history: list,
    current_transcript: str,
    requested_slot: str = "",
    requested_doctor: str = "",
) -> int:
    """Count consecutive recent Receptionist turns that were plain refusals."""
    rec_turns = [
        line.split(":", 1)[1].strip()
        for line in (conversation_history or [])
        if isinstance(line, str) and line.startswith("Receptionist:")
    ]
    cur = (current_transcript or "").strip()
    if cur and (not rec_turns or rec_turns[-1] != cur):
        rec_turns.append(cur)

    count = 0
    for turn in reversed(rec_turns):
        if _is_filler_noise(turn):
            continue
        if _is_refusal_without_alternative(turn, requested_slot, requested_doctor):
            count += 1
        else:
            break
    return count


def _is_generic_pref(value: str, defaults: set[str]) -> bool:
    v = re.sub(r"\s+", " ", (value or "").strip().lower())
    return not v or v in defaults


def _build_direct_request_line(doctor_name: str, slot: str, reason: str, disease: str) -> str:
    """Build a concise fallback request string from the patient's known preferences."""
    doc_specific = not _is_generic_pref(doctor_name, {"any", "any doctor", "any available doctor"})
    slot_specific = not _is_generic_pref(slot, {"any", "any available", "any available time", "any time"})
    parts = []
    if slot_specific and doc_specific:
        parts.append(f"The patient would like to book {slot} with {doctor_name}, if available.")
    elif slot_specific:
        parts.append(f"The patient prefers {slot}, with any available doctor.")
    elif doc_specific:
        parts.append(f"The patient prefers {doctor_name} at any available time.")
    else:
        parts.append("Any available doctor and time works — what slots are open today?")
    cause = reason or (disease if disease and disease != "General Checkup" else "")
    if cause and len(parts) == 1 and "Any available" not in parts[0]:
        return parts[0]
    return parts[0]


def _must_speak_already_known(
    text: str, patient_name: str = "", reason: str = "", disease: str = ""
) -> bool:
    """True when clinic clearly asks for caller-provided basics or prompts caller to talk."""
    t = (text or "").strip()
    if not t or _REFUSAL_RE.search(t):
        return False
    # If the clinic actually named specific times/days (e.g. '5 PM or 7 PM?'), let model decide
    if _TIME_OR_DAY_RE.search(t):
        return False
    has_reason = bool((reason or "").strip() or (disease and disease != "General Checkup"))
    has_name = bool((patient_name or "").strip())
    return bool(
        _ASK_TIME_RE.search(t)
        or _ASK_DOCTOR_RE.search(t)
        or (has_reason and _ASK_REASON_RE.search(t))
        or (has_name and _ASK_NAME_RE.search(t))
        or _PROMPT_SPEAK_RE.match(t)
    )


def _clean_spoken_reply(text: str) -> str:
    """Normalize unicode whitespace/punctuation and wrapping quotes for TTS."""
    cleaned = (
        text.replace("\u202f", " ")
        .replace("\u00a0", " ")
        .replace("\u2011", "-")
        .replace("\u2013", "-")
        .replace("\u2014", ", ")
        .strip()
    )
    if len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in ('"', "'"):
        cleaned = cleaned[1:-1].strip()
    return cleaned


_DEFAULT_HOLD_REPLY = "Just a moment please, let me check this option with the patient."
_DEFAULT_REPEAT_REPLY = "Sorry, could you please repeat that?"


def _looks_like_hold_line(reply: str) -> bool:
    low = (reply or "").lower()
    return "check" in low and "patient" in low


def _parse_turn_json(
    raw: str,
    transcript_text: str,
    allow_ask_patient: bool,
    force_speak: bool = False,
    fallback_speak_reply: str = "",
) -> dict:
    """Parse structured JSON decision returned by the call-turn model."""
    text = (raw or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.DOTALL).strip()

    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        cleaned = _clean_spoken_reply(raw)
        if force_speak and _looks_like_hold_line(cleaned):
            cleaned = fallback_speak_reply or _DEFAULT_REPEAT_REPLY
        return {
            "action": "speak",
            "reply": cleaned or _DEFAULT_REPEAT_REPLY,
            "question": "",
            "options": [],
        }

    if not isinstance(data, dict):
        return {
            "action": "speak",
            "reply": _clean_spoken_reply(str(data)) or _DEFAULT_REPEAT_REPLY,
            "question": "",
            "options": [],
        }

    intent = str(data.get("intent") or "").strip().lower()
    action = str(data.get("action") or "speak").strip().lower()

    speak_only_intents = {"asking_requested_info", "waiting_filler", "confirming_requested", "refusal_no_alternative"}
    if not allow_ask_patient or force_speak or intent in speak_only_intents:
        action = "speak"
    elif intent == "offering_alternative":
        action = "ask_patient"
    elif action != "ask_patient":
        action = "speak"

    reply = _clean_spoken_reply(str(data.get("reply") or ""))
    if action == "ask_patient":
        reply = reply or _DEFAULT_HOLD_REPLY
        question = _clean_spoken_reply(str(data.get("question") or "")) or (
            f"Clinic said: \"{transcript_text}\". How should I respond?"
        )
        raw_opts = data.get("options") or []
        options = [
            _clean_spoken_reply(str(opt))
            for opt in raw_opts
            if isinstance(opt, (str, int, float)) and str(opt).strip()
        ][:3]
        if not options:
            options = ["Accept this option", "Ask for another time/doctor", "Decline politely"]
        return {
            "action": "ask_patient",
            "reply": reply,
            "question": question,
            "options": options,
        }

    if (force_speak or intent in speak_only_intents) and _looks_like_hold_line(reply):
        reply = fallback_speak_reply or _DEFAULT_REPEAT_REPLY

    return {
        "action": "speak",
        "reply": reply or fallback_speak_reply or _DEFAULT_REPEAT_REPLY,
        "question": "",
        "options": [],
    }


def decide_call_turn(
    transcript_text: str,
    conversation_history: list,
    disease: str,
    doctor_name: str,
    slot: str,
    patient_name: str = "",
    reason: str = "",
    user_decision: Optional[str] = None,
) -> dict:
    """Decide the next spoken turn or pause for live patient confirmation.

    Returns a dict:
      {"action": "speak" | "ask_patient" | "noop", "reply": str, "question": str, "options": list[str]}
    """
    if not user_decision:
        if _is_filler_noise(transcript_text):
            return {"action": "noop", "reply": "", "question": "", "options": []}
        if _is_hold_backchannel(transcript_text):
            return {"action": "speak", "reply": "Sure, take your time.", "question": "", "options": []}

    trailing_refusals = _count_trailing_refusals(
        conversation_history, transcript_text, requested_slot=slot, requested_doctor=doctor_name
    )
    if not user_decision and trailing_refusals >= 2:
        return {
            "action": "speak",
            "reply": "Okay, no problem at all. Thank you for checking, goodbye!",
            "question": "",
            "options": [],
        }

    is_first_plain_refusal = (not user_decision) and _is_refusal_without_alternative(
        transcript_text, requested_slot=slot, requested_doctor=doctor_name
    )
    must_speak_known = (not user_decision) and _must_speak_already_known(
        transcript_text, patient_name=patient_name, reason=reason, disease=disease
    )
    force_speak = bool(user_decision) or is_first_plain_refusal or must_speak_known

    doc_specific = not _is_generic_pref(doctor_name, {"any", "any doctor", "any available doctor"})
    slot_specific = not _is_generic_pref(slot, {"any", "any available", "any available time", "any time"})

    if is_first_plain_refusal:
        if doc_specific:
            fallback_speak = (
                f"Okay, what other times with {doctor_name} or other available doctors do you have open?"
            )
        else:
            fallback_speak = "Okay, what other available time slots or doctors do you have open?"
    else:
        fallback_speak = _build_direct_request_line(doctor_name, slot, reason, disease)

    history_text = "\n".join(conversation_history[-12:])  # recent turns

    patient_info = ""
    if patient_name:
        patient_info += f"Patient name: {patient_name}\n"
    if reason:
        patient_info += f"Reason for visit: {reason}\n"
    if disease and disease != "General Checkup":
        patient_info += f"Condition/disease: {disease}\n"

    if user_decision:
        turn_directive = f"""LIVE PATIENT DECISION JUST RECEIVED:
"{user_decision}"
INSTRUCTIONS FOR THIS TURN:
- Always set "intent": "asking_requested_info" (or "confirming_requested") and "action": "speak".
- Relay the patient's decision politely to the receptionist in 1-2 short natural sentences.
- CRITICAL: Only say an appointment is "confirmed" if the RECEPTIONIST has already explicitly confirmed that exact slot is booked/available. Otherwise ASK the receptionist to book/check the patient's chosen slot or doctor."""
    else:
        slot_desc = slot if slot_specific else "any available time (not fixed yet — ask clinic what times are open)"
        doc_desc = doctor_name if doc_specific else "any available doctor"
        turn_directive = f"""RECEPTIONIST JUST SAID:
"{transcript_text}"

FIRST classify "intent" into EXACTLY ONE of:
- "asking_requested_info": Clinic asks for patient name, reason/symptoms, doctor preference, or preferred time slot — OR prompts caller with "Tell me", "Yes?", "Go ahead".
- "waiting_filler": Clinic says "Hold on", "Let me check", "One second", "Okay".
- "confirming_requested": Clinic explicitly confirms booking/availability for the exact requested slot/doctor OR the option the Patient JUST selected in CONVERSATION SO FAR.
- "refusal_no_alternative": Clinic rejects the slot/doctor WITHOUT offering any concrete alternative time, date, or doctor (e.g. "8 PM Dr. Sharma is not available", "Sorry, full").
- "offering_alternative": Clinic states a concrete available OTHER time, date, or doctor (e.g. "Dr. Sharma is open at 6 PM", "Dr. Verma is free at 8 PM", "We have 4 PM or 7 PM").
- "asking_missing_detail": Clinic asks a personal/logistical detail NOT provided in PATIENT'S ORIGINAL REQUEST (e.g. age, phone number, insurance, new/follow-up).

ACTION & REPLY RULES:
1. If intent is "asking_requested_info", "waiting_filler", or "confirming_requested" -> ALWAYS set "action": "speak".
   - Answer directly using PATIENT'S ORIGINAL REQUEST ({slot_desc} with {doc_desc}).
   - NEVER use "ask_patient" when the clinic asks for time/doctor/reason/name!
   - NEVER claim "the appointment is confirmed" unless the RECEPTIONIST explicitly confirmed booking it. If clinic says "Tell me" / "Yes?", politely ask if your requested slot is open.
2. If intent is "refusal_no_alternative" -> ALWAYS set "action": "speak" and ask ONCE what other times (with {doc_desc if doc_specific else 'the doctor'}) OR what other doctors are available instead. Do NOT pause to ask the patient before learning what alternatives exist. Never ask again for a slot/doctor already rejected in CONVERSATION SO FAR.
3. If intent is "offering_alternative" OR "asking_missing_detail" -> ALWAYS set "action": "ask_patient":
   - "reply": "Just a moment please, let me check this option with the patient."
   - "question": crisp 1-sentence summary of the exact slot/doctor options offered or question asked.
   - "options": 2-3 short clear button choices reflecting ONLY the options the clinic actually offered (e.g. ["Book 6 PM with Dr. Sharma", "Book 8 PM with Dr. Verma", "Decline politely"]). NEVER unilaterally accept or reject a changed time/doctor!"""

    prompt = f"""You are a helpful human-sounding assistant calling a clinic on behalf of a patient.
Respond ONLY with a valid JSON object matching:
{{"intent": "...", "action": "speak" | "ask_patient", "reply": "...", "question": "...", "options": ["..."]}}

PATIENT'S ORIGINAL REQUEST:
- Preferred time slot: {slot or 'Any Available Time'}
- Preferred doctor: {doctor_name or 'Any Doctor'}
- {patient_info.strip() or 'No extra patient details provided.'}

CONVERSATION SO FAR:
{history_text or '(just connected)'}

{turn_directive}

STYLE RULES:
- Spoken "reply" must be 1-2 short natural sentences, no quotes, no stage directions.
- NEVER say you are an AI unless directly asked.
- NEVER invent patient details not provided above."""

    allow_ask = (not bool(user_decision)) and (not force_speak)
    try:
        raw = _groq(prompt, max_tokens=450, json_mode=True)
        return _parse_turn_json(
            raw,
            transcript_text,
            allow_ask_patient=allow_ask,
            force_speak=force_speak,
            fallback_speak_reply=fallback_speak,
        )
    except Exception as e:
        print(f"[Calling_Ai] Groq error: {e}")
        return {
            "action": "speak",
            "reply": fallback_speak if is_first_plain_refusal else "I'm sorry, could you please repeat that?",
            "question": "",
            "options": [],
        }


def decide_reply(
    transcript_text: str,
    conversation_history: list,
    disease: str,
    doctor_name: str,
    slot: str,
    patient_name: str = "",
    reason: str = "",
) -> str:
    """Backwards-compatible wrapper returning only the spoken reply string."""
    return decide_call_turn(
        transcript_text=transcript_text,
        conversation_history=conversation_history,
        disease=disease,
        doctor_name=doctor_name,
        slot=slot,
        patient_name=patient_name,
        reason=reason,
    )["reply"]


def summarize_conversation(history: list) -> str:
    """
    After the call ends, produces a summary: goal, outcome, follow-up actions.
    """
    if not history:
        return "No conversation took place."

    history_text = "\n".join(history)

    prompt = f"""Summarize this clinic call transcript briefly:

{history_text}

Provide:
1. Goal of the call
2. Outcome (appointment booked? When? With whom?)
3. Any follow-up actions needed

Keep it concise — 3-5 sentences max."""

    try:
        return _groq(prompt, max_tokens=550) or "Call ended without a summary."
    except Exception as e:
        return f"Summary failed: {e}"