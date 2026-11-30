"""Unit tests for Calling_Ai non-empty reply/summary & TTS empty guard."""

import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

BACKEND_SRC = Path(__file__).resolve().parents[1] / "src"
if str(BACKEND_SRC) not in sys.path:
    sys.path.insert(0, str(BACKEND_SRC))

from agents import Calling_Ai, text_to_speech  # noqa: E402


def _mock_groq_response(content):
    return SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=content))]
    )


def test_decide_reply_uses_low_reasoning_and_falls_back_when_empty():
    fake_client = MagicMock()
    fake_client.chat.completions.create.return_value = _mock_groq_response("")

    with patch.object(Calling_Ai, "_get_groq_client", return_value=fake_client):
        reply = Calling_Ai.decide_reply(
            transcript_text="Okay, so what is your preferred time slot?",
            conversation_history=[],
            disease="Stomach pain",
            doctor_name="Any Doctor",
            slot="Tomorrow 10 AM",
        )

    assert reply == "Sorry, could you please repeat that?"
    kwargs = fake_client.chat.completions.create.call_args.kwargs
    assert kwargs["reasoning_effort"] == "low"
    assert kwargs["max_tokens"] >= 350


def test_decide_reply_strips_quotes_and_unicode_spaces_and_includes_refusal_rules():
    fake_client = MagicMock()
    fake_client.chat.completions.create.return_value = _mock_groq_response('"Tomorrow at 10\u202fAM with Dr.\u202fSharma."')

    with patch.object(Calling_Ai, "_get_groq_client", return_value=fake_client):
        reply = Calling_Ai.decide_reply("Preferred time?", [], "Checkup", "Dr. Sharma", "8 PM")

    assert reply == "Tomorrow at 10 AM with Dr. Sharma."
    prompt = fake_client.chat.completions.create.call_args.kwargs["messages"][0]["content"]
    assert "Never ask again for a slot/doctor already rejected" in prompt
    assert "ask_patient" in prompt


def test_decide_reply_closes_politely_after_consecutive_refusals():
    history = [
        "AI: Is there a slot at 8 PM with Dr. Sharma?",
        "Receptionist: No.",
        "AI: When is the earliest available slot?",
        "Receptionist: No.",
    ]
    with patch.object(Calling_Ai, "_get_groq_client") as mocked_client:
        reply = Calling_Ai.decide_reply("No.", history, "Checkup", "Dr. Sharma", "8 PM")

    assert "thank you" in reply.lower() and "goodbye" in reply.lower()
    assert not mocked_client.called


def test_decide_reply_does_not_abort_when_alternative_slot_offered():
    history = [
        "AI: Is there a slot at 8 PM with Dr. Sharma?",
        "Receptionist: No.",
        "AI: What about earlier?",
        "Receptionist: No, tomorrow 10 AM is open.",
    ]
    fake_client = MagicMock()
    fake_client.chat.completions.create.return_value = _mock_groq_response("10 AM tomorrow works, thank you!")

    with patch.object(Calling_Ai, "_get_groq_client", return_value=fake_client):
        reply = Calling_Ai.decide_reply("No, tomorrow 10 AM is open.", history, "Checkup", "Dr. Sharma", "8 PM")

    assert fake_client.chat.completions.create.called
    assert "10 AM" in reply


def test_summarize_conversation_passes_expanded_token_budget():
    fake_client = MagicMock()
    fake_client.chat.completions.create.return_value = _mock_groq_response("Goal: Book slot. Outcome: Booked.")

    with patch.object(Calling_Ai, "_get_groq_client", return_value=fake_client):
        summary = Calling_Ai.summarize_conversation(["Receptionist: Hello", "AI: Hi"])

    assert "Outcome: Booked." in summary
    kwargs = fake_client.chat.completions.create.call_args.kwargs
    assert kwargs["reasoning_effort"] == "low"
    assert kwargs["max_tokens"] >= 500


def test_text_to_speech_skips_http_call_on_empty_text():
    with patch("agents.text_to_speech.requests.post") as mocked_post:
        assert text_to_speech.text_to_speech("") is None
        assert text_to_speech.text_to_speech("   \n ") is None
        assert not mocked_post.called


def test_decide_call_turn_parses_ask_patient_and_respects_user_decision():
    ask_payload = {
        "action": "ask_patient",
        "reply": "Just a moment please, let me check this option with the patient.",
        "question": "Clinic offered Dr. Verma at 8 PM or Dr. Sharma at 5 PM.",
        "options": ["Take 8 PM with Dr. Verma", "Take 5 PM with Dr. Sharma", "Ask for tomorrow"],
    }
    fake_client = MagicMock()
    fake_client.chat.completions.create.return_value = _mock_groq_response(
        __import__("json").dumps(ask_payload)
    )

    with patch.object(Calling_Ai, "_get_groq_client", return_value=fake_client):
        turn = Calling_Ai.decide_call_turn(
            transcript_text="Dr. Sharma is busy at 8 PM, Dr. Verma is open at 8 PM.",
            conversation_history=[],
            disease="Checkup",
            doctor_name="Dr. Sharma",
            slot="8 PM",
        )

    assert turn["action"] == "ask_patient"
    assert "Dr. Verma" in turn["question"]
    assert len(turn["options"]) == 3

    # Even if model tries to ask_patient after user already decided, force action="speak".
    with patch.object(Calling_Ai, "_get_groq_client", return_value=fake_client):
        followup = Calling_Ai.decide_call_turn(
            transcript_text="Dr. Sharma is busy at 8 PM, Dr. Verma is open at 8 PM.",
            conversation_history=[],
            disease="Checkup",
            doctor_name="Dr. Sharma",
            slot="8 PM",
            user_decision="Take 8 PM with Dr. Verma",
        )
    assert followup["action"] == "speak"


def test_submit_user_decision_validates_state_and_ownership():
    from agents import Calling

    with Calling._status_lock:
        prev = dict(Calling._CALL_STATUS)
    try:
        Calling._set_status(state="awaiting_user", owner_user_id="user-1")
        try:
            Calling.submit_user_decision("Accept 5 PM", user_id="other-user")
            assert False, "Expected PermissionError"
        except PermissionError:
            pass

        res = Calling.submit_user_decision("Accept 5 PM", user_id="user-1")
        assert res["status"] == "received"
        assert Calling._USER_DECISION_EVENT.is_set()
        assert Calling.get_call_status()["state"] == "in_call"
        assert Calling.get_call_status()["pending_question"] is None
    finally:
        with Calling._status_lock:
            Calling._CALL_STATUS.update(prev)
        Calling._USER_DECISION_EVENT.clear()


def test_filler_and_hold_backchannels_never_trigger_ask_patient():
    with patch.object(Calling_Ai, "_get_groq_client") as mocked_client:
        turn_uh = Calling_Ai.decide_call_turn("Uh,", [], "Stomach pain", "Dr. Sharma", "8 PM")
        turn_wait = Calling_Ai.decide_call_turn(
            "Okay, let me check", [], "Stomach pain", "Dr. Sharma", "8 PM"
        )

    assert turn_uh["action"] == "noop"
    assert turn_wait == {
        "action": "speak",
        "reply": "Sure, take your time.",
        "question": "",
        "options": [],
    }
    assert not mocked_client.called


def test_asking_known_slot_or_first_refusal_never_pauses_patient():
    # Even if model mistakenly picks ask_patient for preferred slot or 1st refusal, guard overrides it.
    bogus_ask = {
        "intent": "asking_missing_detail",
        "action": "ask_patient",
        "reply": "Just a moment please, let me check this option with the patient.",
        "question": "Accept 8 PM with Dr. Sharma?",
        "options": ["Accept 8 PM with Dr. Sharma"],
    }
    fake_client = MagicMock()
    fake_client.chat.completions.create.return_value = _mock_groq_response(
        __import__("json").dumps(bogus_ask)
    )

    with patch.object(Calling_Ai, "_get_groq_client", return_value=fake_client):
        slot_turn = Calling_Ai.decide_call_turn(
            "So what is your preferred time slot then?",
            [],
            "Stomach pain",
            "Dr. Sharma",
            "8 PM",
            reason="Severe stomach pain",
        )
        refusal_turn = Calling_Ai.decide_call_turn(
            "Uh, but 8 PM, Dr. Sharma is not available.",
            [],
            "Stomach pain",
            "Dr. Sharma",
            "8 PM",
        )
        tell_me_turn = Calling_Ai.decide_call_turn(
            "Tell me.",
            [],
            "Stomach pain",
            "Dr. Sharma",
            "8 PM",
        )

    assert slot_turn["action"] == "speak"
    assert "8 PM" in slot_turn["reply"]
    assert "check" not in slot_turn["reply"].lower()

    assert refusal_turn["action"] == "speak"
    assert "other" in refusal_turn["reply"].lower()
    assert "check" not in refusal_turn["reply"].lower()

    assert tell_me_turn["action"] == "speak"
    assert "8 PM" in tell_me_turn["reply"]


def test_echoed_rejected_slot_still_counts_as_plain_refusal():
    history = [
        "AI: Calling for 8 PM with Dr. Sharma.",
        "Receptionist: Uh, but 8 PM, Dr. Sharma is not available.",
        "AI: What other times or doctors are open?",
    ]
    with patch.object(Calling_Ai, "_get_groq_client") as mocked_client:
        turn = Calling_Ai.decide_call_turn(
            "No, nothing is open today.",
            history,
            "Stomach pain",
            "Dr. Sharma",
            "8 PM",
        )
    assert turn["action"] == "speak"
    assert "goodbye" in turn["reply"].lower()
    assert not mocked_client.called


def test_offering_alternative_forces_ask_patient_even_if_model_says_speak():
    auto_speak_payload = {
        "intent": "offering_alternative",
        "action": "speak",
        "reply": "Okay let's book 6 PM with Dr. Sharma instead.",
        "question": "Dr. Sharma is available at 6 PM instead of 8 PM. Book 6 PM?",
        "options": ["Book 6 PM with Dr. Sharma", "Ask for another doctor at 8 PM"],
    }
    fake_client = MagicMock()
    fake_client.chat.completions.create.return_value = _mock_groq_response(
        __import__("json").dumps(auto_speak_payload)
    )
    with patch.object(Calling_Ai, "_get_groq_client", return_value=fake_client):
        turn = Calling_Ai.decide_call_turn(
            "Dr. Sharma is not free at 8, we have 6 PM with Dr. Sharma.",
            [],
            "Stomach pain",
            "Dr. Sharma",
            "8 PM",
        )
    assert turn["action"] == "ask_patient"
    assert len(turn["options"]) == 2


def test_speech_to_text_imports_without_initializing_portaudio():
    import importlib

    prev_mod = sys.modules.pop("agents.speech_to_text", None)
    prev_sd = sys.modules.get("sounddevice")
    # Blocking sounddevice simulates a headless Linux runner without PulseAudio/PortAudio
    sys.modules["sounddevice"] = None
    try:
        mod = importlib.import_module("agents.speech_to_text")
        assert hasattr(mod, "transcribe_audio")
        assert hasattr(mod, "connect_assemblyai")
    finally:
        if prev_sd is None:
            sys.modules.pop("sounddevice", None)
        else:
            sys.modules["sounddevice"] = prev_sd
        sys.modules.pop("agents.speech_to_text", None)
        if prev_mod is not None:
            sys.modules["agents.speech_to_text"] = prev_mod
