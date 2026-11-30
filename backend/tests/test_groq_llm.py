"""Tests for Groq tool_use_failed recovery in `agents.groq_llm`."""

import json
import sys
from pathlib import Path
from unittest.mock import patch

import pytest

BACKEND_SRC = Path(__file__).resolve().parents[1] / "src"
if str(BACKEND_SRC) not in sys.path:
    sys.path.insert(0, str(BACKEND_SRC))

from agents.crew import MedicineInteractionOutput  # noqa: E402
from agents.groq_llm import (  # noqa: E402
    DEFAULT_GROQ_MODEL,
    ResilientGroqLLM,
    build_groq_llm,
    recover_groq_tool_use_answer,
)


def _sample_interaction_error() -> str:
    payload = {
        "name": "Answer",
        "arguments": {
            "medicines_checked": ["warfarin", "aspirin", "cetirizine", "amoxicillin"],
            "interactions": [
                {
                    "medicine_a": "warfarin",
                    "medicine_b": "aspirin",
                    "severity": "Major",
                    "description": "Increased bleeding risk when taken together.",
                    "recommendation": "Consult your doctor before combining.",
                }
            ],
            "has_major_interaction": True,
            "overall_safety_summary": "Warfarin with aspirin carries a major bleeding risk.",
            "recommendation": "Avoid combining without medical supervision.",
            "disclaimer": "AI-generated educational information.",
        },
    }
    err_body = {
        "error": {
            "message": "Tool choice is none, but model called a tool",
            "type": "invalid_request_error",
            "code": "tool_use_failed",
            "failed_generation": json.dumps(payload),
        }
    }
    return f"litellm.BadRequestError: GroqException - {json.dumps(err_body)}"


def test_recover_extracts_answer_arguments_into_valid_pydantic_json():
    err = RuntimeError(_sample_interaction_error())
    recovered = recover_groq_tool_use_answer(err, has_tools=False)

    assert recovered is not None
    assert recovered.startswith("Thought:")
    assert "Final Answer:" in recovered

    json_part = recovered.split("Final Answer:", 1)[1].strip()
    parsed = MedicineInteractionOutput.model_validate_json(json_part)
    assert parsed.has_major_interaction is True
    assert parsed.medicines_checked == ["warfarin", "aspirin", "cetirizine", "amoxicillin"]
    assert parsed.interactions[0].medicine_a == "warfarin"
    assert parsed.interactions[0].severity == "Major"


def test_recover_handles_xml_wrapped_failed_generation():
    inner = {"urgency_level": "Home Care", "headline": "Mild fever"}
    err_body = {
        "error": {
            "message": "Tool choice is none, but model called a tool",
            "code": "tool_use_failed",
            "failed_generation": f"<function=Answer>{json.dumps(inner)}</function>",
        }
    }
    recovered = recover_groq_tool_use_answer(f"GroqException - {json.dumps(err_body)}")
    assert recovered is not None
    assert json.loads(recovered.split("Final Answer:", 1)[1].strip()) == inner


def test_recover_returns_none_when_real_tools_exist():
    err = RuntimeError(_sample_interaction_error())
    assert recover_groq_tool_use_answer(err, has_tools=True) is None


def test_resilient_llm_recovers_without_second_call_when_no_tools():
    llm = build_groq_llm(temperature=0.1, api_key="test-key")
    assert isinstance(llm, ResilientGroqLLM)
    assert llm.model == DEFAULT_GROQ_MODEL

    with patch("crewai.llm.LLM.call", side_effect=RuntimeError(_sample_interaction_error())) as mocked_call:
        out = llm.call([{"role": "user", "content": "Check warfarin and aspirin"}])

    assert mocked_call.call_count == 1
    json_part = out.split("Final Answer:", 1)[1].strip()
    parsed = MedicineInteractionOutput.model_validate_json(json_part)
    assert parsed.has_major_interaction is True


def test_resilient_llm_retries_once_when_unrecoverable_or_tools_present():
    llm = build_groq_llm(temperature=0.2, api_key="test-key")
    unrecoverable = RuntimeError(
        'GroqException - {"error":{"message":"Tool choice is none, but model called a tool","code":"tool_use_failed","failed_generation":"not-json"}}'
    )

    with patch("crewai.llm.LLM.call", side_effect=[unrecoverable, "Final Answer: ok"]) as mocked_call:
        out = llm.call([{"role": "user", "content": "hi"}])

    assert out == "Final Answer: ok"
    assert mocked_call.call_count == 2
    retry_messages = mocked_call.call_args_list[1].args[0]
    assert "Do NOT invoke any tool" in retry_messages[-1]["content"]


def test_resilient_llm_re_raises_unrelated_errors():
    llm = build_groq_llm(temperature=0.1, api_key="test-key")
    with patch("crewai.llm.LLM.call", side_effect=ValueError("unrelated error")):
        with pytest.raises(ValueError, match="unrelated error"):
            llm.call("hello")
