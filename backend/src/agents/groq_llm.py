"""Resilient Groq LLM wrapper for CrewAI agents.

`groq/openai/gpt-oss-120b` occasionally emits a Harmony-format tool call
(e.g. `{"name": "Answer", "arguments": {...}}`) even when CrewAI invokes
the model with no tools. Groq's API rejects that with HTTP 400
(`code: "tool_use_failed"`, `"Tool choice is none, but model called a tool"`),
embedding the model's generated JSON inside `failed_generation`.

`ResilientGroqLLM` recovers valid final-answer JSON directly from that payload
when no tools were expected (saving a round-trip against Groq's TPM cap), or
retries once with an explicit plain-text guardrail when recovery isn't safe.
"""

from __future__ import annotations

import json
import logging
import os
import re
from typing import Any, Optional

from crewai import LLM

logger = logging.getLogger(__name__)

DEFAULT_GROQ_MODEL = "groq/openai/gpt-oss-120b"

_NO_TOOL_REMINDER = (
    "IMPORTANT: Do NOT invoke any tool or function call such as 'Answer'. "
    "Respond ONLY in plain text using:\n"
    "Thought: I now can give a great answer\n"
    "Final Answer: <your complete answer>"
)

_XML_FUNC_RE = re.compile(r"<function=[^>]+>(?P<body>.*?)</function>", re.DOTALL)


def _is_tool_use_failed_error(err_text: str) -> bool:
    return "tool_use_failed" in err_text or "Tool choice is none" in err_text


def _extract_groq_error_payload(err_text: str) -> Optional[dict]:
    """Find and parse the Groq JSON error object inside an exception message."""
    decoder = json.JSONDecoder()
    for idx, ch in enumerate(err_text):
        if ch != "{":
            continue
        try:
            obj, _ = decoder.raw_decode(err_text, idx)
        except json.JSONDecodeError:
            continue
        if isinstance(obj, dict) and isinstance(obj.get("error"), dict):
            return obj["error"]
    return None


def _stringify_arguments(args: Any) -> Optional[str]:
    """Normalize dict or JSON-string tool arguments into a non-empty string."""
    if isinstance(args, dict) and args:
        return json.dumps(args, ensure_ascii=False)
    if isinstance(args, str) and args.strip():
        stripped = args.strip()
        try:
            parsed = json.loads(stripped)
            if isinstance(parsed, dict) and parsed:
                return json.dumps(parsed, ensure_ascii=False)
        except json.JSONDecodeError:
            pass
        return stripped
    return None


def _unwrap_failed_generation(failed_gen: str) -> Optional[str]:
    """Extract the underlying answer JSON/text from Groq's failed_generation string."""
    if not isinstance(failed_gen, str) or not failed_gen.strip():
        return None
    text = failed_gen.strip()

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        parsed = None

    if isinstance(parsed, dict):
        if "arguments" in parsed:
            return _stringify_arguments(parsed["arguments"])
        fn_block = parsed.get("function")
        if isinstance(fn_block, dict) and "arguments" in fn_block:
            return _stringify_arguments(fn_block["arguments"])
        if parsed and set(parsed.keys()) - {"name", "type", "id"}:
            return json.dumps(parsed, ensure_ascii=False)

    xml_match = _XML_FUNC_RE.search(text)
    if xml_match:
        body = xml_match.group("body").strip()
        if body.startswith("(") and body.endswith(")"):
            body = body[1:-1].strip()
        return _stringify_arguments(body)

    return None


def recover_groq_tool_use_answer(
    err: Exception | str,
    has_tools: bool = False,
) -> Optional[str]:
    """
    If `err` is Groq's `tool_use_failed` on a tool-less call and embeds a valid
    structured answer in `failed_generation`, return a CrewAI-formatted response
    (`Thought: ...\\nFinal Answer: ...`). Otherwise return None.
    """
    if has_tools:
        return None

    err_text = str(err)
    if not _is_tool_use_failed_error(err_text):
        return None

    err_obj = _extract_groq_error_payload(err_text)
    if not err_obj:
        return None

    unwrapped = _unwrap_failed_generation(err_obj.get("failed_generation", ""))
    if not unwrapped:
        return None

    return f"Thought: I now can give a great answer\nFinal Answer: {unwrapped}"


def _append_no_tool_reminder(messages: str | list[dict[str, str]]) -> str | list[dict[str, str]]:
    """Return a copy of messages with an explicit reminder not to emit tool calls."""
    if isinstance(messages, str):
        return f"{messages}\n\n{_NO_TOOL_REMINDER}"
    updated = [dict(m) for m in messages]
    updated.append({"role": "user", "content": _NO_TOOL_REMINDER})
    return updated


class ResilientGroqLLM(LLM):
    """CrewAI LLM subclass that recovers/retries Groq `tool_use_failed` errors."""

    def call(
        self,
        messages: str | list[dict[str, str]],
        tools: list[dict] | None = None,
        callbacks: list[Any] | None = None,
        available_functions: dict[str, Any] | None = None,
        from_task: Any | None = None,
        from_agent: Any | None = None,
    ) -> str | Any:
        try:
            return super().call(
                messages,
                tools=tools,
                callbacks=callbacks,
                available_functions=available_functions,
                from_task=from_task,
                from_agent=from_agent,
            )
        except Exception as err:
            if not _is_tool_use_failed_error(str(err)):
                raise

            has_tools = bool(tools or available_functions)
            recovered = recover_groq_tool_use_answer(err, has_tools=has_tools)
            if recovered is not None:
                logger.warning(
                    "Recovered Groq tool_use_failed payload directly into Final Answer (%s).",
                    self.model,
                )
                return recovered

            logger.warning(
                "Groq tool_use_failed unrecoverable directly; retrying once without fake tool calls (%s).",
                self.model,
            )
            return super().call(
                _append_no_tool_reminder(messages),
                tools=tools,
                callbacks=callbacks,
                available_functions=available_functions,
                from_task=from_task,
                from_agent=from_agent,
            )


def build_groq_llm(
    temperature: float = 0.1,
    api_key: Optional[str] = None,
    model: str = DEFAULT_GROQ_MODEL,
) -> ResilientGroqLLM:
    """Factory used by all CrewAI agents in `crew.py`."""
    return ResilientGroqLLM(
        model=model,
        temperature=temperature,
        api_key=api_key if api_key is not None else os.getenv("GROQ_API_KEY"),
    )
