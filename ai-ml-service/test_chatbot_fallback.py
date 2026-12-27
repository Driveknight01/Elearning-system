import asyncio
import json
import httpx
import pytest

from app.chatbot import llm_provider
from app.chatbot.chat_service import generate_emind_reply
from app.core.config import settings


def _make_response(status_code: int, body: dict) -> httpx.Response:
    return httpx.Response(
        status_code=status_code,
        json=body,
        request=httpx.Request("POST", "https://mock.local/v1"),
    )


@pytest.fixture(autouse=True)
def _clean_cooldowns_and_defaults(monkeypatch):
    llm_provider.reset_cooldowns()
    monkeypatch.setattr(settings, "LLM_PROVIDER_ORDER", "gemini,groq,cerebras,openrouter,deepseek,openai,custom")
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    monkeypatch.setattr(settings, "GEMINI_MODEL", "gemini-3.5-flash-lite")
    monkeypatch.setattr(settings, "GEMINI_PREMIUM_MODEL", "gemini-3.5-flash")
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", "gemini-3.8-flash")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "")
    monkeypatch.setattr(settings, "GROQ_MODEL", "llama-3.3-70b-versatile")
    monkeypatch.setattr(settings, "GROQ_FALLBACK_MODEL", "llama-3.1-8b-instant")
    monkeypatch.setattr(settings, "CEREBRAS_API_KEY", "")
    monkeypatch.setattr(settings, "OPENROUTER_API_KEY", "")
    monkeypatch.setattr(settings, "DEEPSEEK_API_KEY", "")
    monkeypatch.setattr(settings, "OPENAI_API_KEY", "")
    monkeypatch.setattr(settings, "CUSTOM_LLM_BASE_URL", "")
    monkeypatch.setattr(settings, "CUSTOM_LLM_API_KEY", "")
    monkeypatch.setattr(settings, "CUSTOM_LLM_MODEL", "")
    yield
    llm_provider.reset_cooldowns()


def test_gemini_busy_503_falls_back_to_groq(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setattr(settings, "GEMINI_PREMIUM_MODEL", "")
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", "")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "fake-groq-key")

    called_urls = []

    async def fake_post(self, url, **kwargs):
        called_urls.append(url)
        if "generativelanguage.googleapis.com" in url:
            return _make_response(503, {"error": {"message": "Service Unavailable"}})
        if "api.groq.com" in url:
            payload = {
                "session_title": "Định Luật Ohm",
                "reply": "Chào bạn! Định luật Ohm là $I = \\frac{U}{R}$.",
                "intent": "GENERAL_CHAT",
                "suggested_set": None,
            }
            return _make_response(
                200,
                {"choices": [{"message": {"content": json.dumps(payload, ensure_ascii=False)}}]},
            )
        raise AssertionError(f"Unexpected URL: {url}")

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    result = asyncio.run(generate_emind_reply(user_prompt="Giải thích định luật Ohm"))
    assert "Định luật Ohm" in result["reply"]
    assert result["intent"] == "GENERAL_CHAT"
    assert result["session_title"] == "Định Luật Ohm"
    assert any("generativelanguage.googleapis.com" in u for u in called_urls)
    assert any("api.groq.com" in u for u in called_urls)


def test_timeout_and_429_chain_falls_back_to_openrouter(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setattr(settings, "GEMINI_PREMIUM_MODEL", "")
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", "")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "fake-groq-key")
    monkeypatch.setattr(settings, "GROQ_FALLBACK_MODEL", "")
    monkeypatch.setattr(settings, "OPENROUTER_API_KEY", "fake-or-key")
    monkeypatch.setattr(settings, "OPENROUTER_FALLBACK_MODEL", "")

    async def fake_post(self, url, **kwargs):
        if "generativelanguage.googleapis.com" in url:
            raise httpx.ReadTimeout("timed out")
        if "api.groq.com" in url:
            return _make_response(429, {"error": {"message": "Rate limited"}})
        if "openrouter.ai" in url:
            payload = {
                "session_title": "Từ Vựng IELTS",
                "reply": "Dưới đây là bộ thẻ từ vựng IELTS cho bạn!",
                "intent": "GENERATE_FLASHCARD_SET",
                "suggested_set": {
                    "title": "IELTS Band 7",
                    "description": "Từ vựng thông dụng",
                    "tags": ["ielts"],
                    "cards": [{"term": "Resilient", "definition": "Kiên cường"}],
                },
            }
            return _make_response(
                200,
                {"choices": [{"message": {"content": json.dumps(payload, ensure_ascii=False)}}]},
            )
        raise AssertionError(f"Unexpected URL: {url}")

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    result = asyncio.run(generate_emind_reply(user_prompt="Tạo bộ thẻ từ vựng IELTS"))
    assert result["intent"] == "GENERATE_FLASHCARD_SET"
    assert result["suggested_set"]["title"] == "IELTS Band 7"
    assert len(result["suggested_set"]["cards"]) == 1


def test_404_model_enters_cooldown_and_is_skipped_on_next_request(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setattr(settings, "GEMINI_PREMIUM_MODEL", "")
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", "")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "fake-groq-key")
    monkeypatch.setattr(settings, "GROQ_FALLBACK_MODEL", "")

    gemini_calls = 0
    groq_calls = 0

    async def fake_post(self, url, **kwargs):
        nonlocal gemini_calls, groq_calls
        if "generativelanguage.googleapis.com" in url:
            gemini_calls += 1
            return _make_response(404, {"error": {"message": "Model not found"}})
        if "api.groq.com" in url:
            groq_calls += 1
            payload = {
                "session_title": "Test Cooldown",
                "reply": "Phản hồi từ Groq!",
                "intent": "GENERAL_CHAT",
                "suggested_set": None,
            }
            return _make_response(
                200,
                {"choices": [{"message": {"content": json.dumps(payload, ensure_ascii=False)}}]},
            )
        raise AssertionError(f"Unexpected URL: {url}")

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    # First call hits Gemini (404 -> cooldown), then falls back to Groq
    r1 = asyncio.run(generate_emind_reply(user_prompt="Câu hỏi 1"))
    assert "Groq" in r1["reply"]
    assert gemini_calls == 1
    assert groq_calls == 1

    # Second call should skip Gemini completely because it is in cooldown
    r2 = asyncio.run(generate_emind_reply(user_prompt="Câu hỏi 2"))
    assert "Groq" in r2["reply"]
    assert gemini_calls == 1
    assert groq_calls == 2


def test_openai_compat_retries_without_json_mode_on_400(monkeypatch):
    monkeypatch.setattr(settings, "OPENROUTER_API_KEY", "fake-or-key")
    monkeypatch.setattr(settings, "OPENROUTER_FALLBACK_MODEL", "")

    seen_response_formats = []

    async def fake_post(self, url, **kwargs):
        body = kwargs.get("json") or {}
        seen_response_formats.append("response_format" in body)
        if "response_format" in body:
            return _make_response(400, {"error": {"message": "response_format not supported"}})
        payload = {
            "session_title": "Hóa Học Hữu Cơ",
            "reply": "Ankan có công thức chung là $C_nH_{2n+2}$.",
            "intent": "GENERAL_CHAT",
            "suggested_set": None,
        }
        return _make_response(
            200,
            {"choices": [{"message": {"content": f"```json\n{json.dumps(payload, ensure_ascii=False)}\n```"}}]},
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    result = asyncio.run(generate_emind_reply(user_prompt="Công thức chung của ankan"))
    assert seen_response_formats == [True, False]
    assert "Ankan" in result["reply"]


def test_all_providers_fail_returns_graceful_message(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setattr(settings, "GEMINI_PREMIUM_MODEL", "")
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", "")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "fake-groq-key")
    monkeypatch.setattr(settings, "GROQ_FALLBACK_MODEL", "")

    async def fake_post(self, url, **kwargs):
        return _make_response(503, {"error": {"message": "Busy"}})

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    result = asyncio.run(generate_emind_reply(user_prompt="Xin chào EMind"))
    assert result["intent"] == "GENERAL_CHAT"
    assert "gián đoạn" in result["reply"]


def test_gemini_thought_parts_are_filtered_out(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setattr(settings, "GEMINI_PREMIUM_MODEL", "")
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", "")

    payload = {
        "session_title": "Axit Vô Cơ",
        "reply": "Chào bạn! Các axit vô cơ phổ biến gồm $HCl$, $H_2SO_4$, $HNO_3$.",
        "intent": "GENERAL_CHAT",
        "suggested_set": None,
    }

    async def fake_post(self, url, **kwargs):
        assert kwargs["json"]["generationConfig"]["maxOutputTokens"] == 4096
        return _make_response(
            200,
            {
                "candidates": [
                    {
                        "finishReason": "STOP",
                        "content": {
                            "parts": [
                                {"thought": True, "text": "Let's be careful with backslashes in JSON strings!"},
                                {"text": json.dumps(payload, ensure_ascii=False)},
                            ]
                        },
                    }
                ]
            },
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    result = asyncio.run(generate_emind_reply(user_prompt="Phương trình hóa học axit vô cơ"))
    assert "Let's be careful" not in result["reply"]
    assert "axit vô cơ" in result["reply"]
    assert result["session_title"] == "Axit Vô Cơ"


def test_truncated_json_is_never_leaked_raw(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setattr(settings, "GEMINI_PREMIUM_MODEL", "")
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", "")

    async def fake_post(self, url, **kwargs):
        return _make_response(
            200,
            {
                "candidates": [
                    {
                        "finishReason": "MAX_TOKENS",
                        "content": {
                            "parts": [
                                {"text": '{\n"session_title": "Axit Vô Cơ",\n"reply": "Chào bạn! Các axit'}
                            ]
                        },
                    }
                ]
            },
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    result = asyncio.run(generate_emind_reply(user_prompt="Phương trình hóa học axit vô cơ"))
    assert '"session_title"' not in result["reply"]


def test_gemini_503_failfast_skips_other_gemini_models_and_jumps_to_groq(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setattr(settings, "GEMINI_MODEL", "gemini-3.5-flash-lite")
    monkeypatch.setattr(settings, "GEMINI_PREMIUM_MODEL", "gemini-3.5-flash")
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", "gemini-3.8-flash")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "fake-groq-key")

    called_urls = []

    async def fake_post(self, url, **kwargs):
        called_urls.append(url)
        if "generativelanguage.googleapis.com" in url:
            return _make_response(503, {"error": {"message": "Overloaded"}})
        if "api.groq.com" in url:
            payload = {
                "session_title": "Động Lượng",
                "reply": "Chào bạn! Động lượng được tính bằng $p = m \\cdot v$.",
                "intent": "GENERAL_CHAT",
                "suggested_set": None,
            }
            return _make_response(
                200,
                {"choices": [{"message": {"content": json.dumps(payload, ensure_ascii=False)}}]},
            )
        raise AssertionError(f"Unexpected URL: {url}")

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    result = asyncio.run(generate_emind_reply(user_prompt="Công thức tính động lượng"))
    assert "Động lượng" in result["reply"]
    # Must only call gemini-3.5-flash-lite once, skip gemini-3.5-flash & gemini-3.8-flash, and jump straight to Groq
    assert len(called_urls) == 2
    assert "gemini-3.5-flash-lite" in called_urls[0]
    assert "api.groq.com" in called_urls[1]


def test_openrouter_429_still_tries_openrouter_free_fallback(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setattr(settings, "OPENROUTER_API_KEY", "fake-or-key")
    monkeypatch.setattr(settings, "OPENROUTER_MODEL", "google/gemma-4-31b-it:free")
    monkeypatch.setattr(settings, "OPENROUTER_FALLBACK_MODEL", "openrouter/free")

    called_models = []

    async def fake_post(self, url, **kwargs):
        if "generativelanguage.googleapis.com" in url:
            return _make_response(503, {"error": {"message": "Busy"}})
        if "openrouter.ai" in url:
            model = (kwargs.get("json") or {}).get("model")
            called_models.append(model)
            if model == "google/gemma-4-31b-it:free":
                return _make_response(429, {"error": {"message": "Rate limited"}})
            if model == "openrouter/free":
                payload = {
                    "session_title": "Định Luật Newton",
                    "reply": "Chào bạn! Định luật II Newton là $F = m \\cdot a$.",
                    "intent": "GENERAL_CHAT",
                    "suggested_set": None,
                }
                return _make_response(
                    200,
                    {"choices": [{"message": {"content": json.dumps(payload, ensure_ascii=False)}}]},
                )
        raise AssertionError(f"Unexpected URL: {url}")

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    result = asyncio.run(generate_emind_reply(user_prompt="Định luật II Newton"))
    assert called_models == ["google/gemma-4-31b-it:free", "openrouter/free"]
    assert "Newton" in result["reply"]


def test_repair_latex_control_chars_from_single_escaped_json():
    from app.chatbot.chat_service import _extract_json_from_text

    # Simulate LLM emitting single backslash "\text{hằng số}", "\frac{1}{2}", and "\rightleftharpoons" inside JSON
    raw = r'{"session_title": "Dao Động", "reply": "$W = \frac{1}{2}kA^2 = \text{hằng số}$ và $CO_3^{2-} + H_2O \rightleftharpoons HCO_3^- + OH^-$", "intent": "GENERAL_CHAT", "suggested_set": null}'
    parsed = _extract_json_from_text(raw)
    assert parsed is not None
    assert r"\text{hằng số}" in parsed["reply"]
    assert r"\frac{1}{2}" in parsed["reply"]
    assert r"\rightleftharpoons" in parsed["reply"]
    assert "\r" not in parsed["reply"]
    assert "\t" not in parsed["reply"]
    assert "\x0c" not in parsed["reply"]


def test_flashcard_creation_customize_intent(monkeypatch):
    from app.chatbot.chat_service import _is_flashcard_creation_query

    assert _is_flashcard_creation_query("tôi muốn tạo 1 bộ thẻ mới") is True
    assert (
        _is_flashcard_creation_query(
            "chủ đề du lịch trong tiếng anh",
            history=[
                {
                    "role": "assistant",
                    "content": "Chào bạn! Rất vui được hỗ trợ bạn. Để tạo bộ thẻ ghi nhớ mới, bạn muốn tạo dựa trên chủ đề gì?",
                }
            ],
        )
        is True
    )
    assert _is_flashcard_creation_query("cho t công thức tích phân") is False

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setattr(settings, "GEMINI_PREMIUM_MODEL", "")
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", "")

    payload = {
        "session_title": "Từ Vựng Du Lịch Tiếng Anh",
        "reply": 'Tuyệt vời! Bạn hãy chọn số lượng thẻ và định dạng thẻ cho chủ đề "Du lịch tiếng Anh" nhé!',
        "intent": "CUSTOMIZE_FLASHCARD_SET",
        "suggested_set": None,
    }

    async def fake_post(self, url, **kwargs):
        return _make_response(
            200,
            {"candidates": [{"content": {"parts": [{"text": json.dumps(payload, ensure_ascii=False)}]}}]},
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    result = asyncio.run(
        generate_emind_reply(
            user_prompt="chủ đề du lịch trong tiếng anh",
            history=[
                {
                    "role": "assistant",
                    "content": "Chào bạn! Rất vui được hỗ trợ bạn. Để tạo bộ thẻ ghi nhớ mới, bạn muốn tạo dựa trên chủ đề gì?",
                }
            ],
        )
    )
    assert result["intent"] == "CUSTOMIZE_FLASHCARD_SET"
    assert result["suggested_set"] is None
    assert result["session_title"] == "Từ Vựng Du Lịch Tiếng Anh"


def test_flashcard_topic_reply_never_lectures_even_if_llm_forgets(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setattr(settings, "GEMINI_PREMIUM_MODEL", "")
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", "")

    # Simulate an LLM mistakenly lecturing on physics instead of returning CUSTOMIZE_FLASHCARD_SET
    wrong_payload = {
        "session_title": "Công Thức Vật Lý Con Lắc Lò Xo",
        "reply": "## 1. Tần số góc, chu kỳ và tần số\n- **Tần số góc:** $\\omega = \\sqrt{k/m}$",
        "intent": "GENERAL_CHAT",
        "suggested_set": None,
    }

    async def fake_post(self, url, **kwargs):
        return _make_response(
            200,
            {"candidates": [{"content": {"parts": [{"text": json.dumps(wrong_payload, ensure_ascii=False)}]}}]},
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    history = [
        {"role": "user", "content": "t cần tạo 1 bộ thẻ"},
        {
            "role": "assistant",
            "content": "Chào bạn! Mình rất sẵn sàng giúp bạn tạo một bộ flashcard chất lượng trên ELearner. Bạn có thể cho mình biết Chủ đề, Số lượng thẻ và định dạng bạn mong muốn là gì?",
        },
    ]

    result = asyncio.run(generate_emind_reply(user_prompt="công thức vật lý con lắc lò xo", history=history))
    assert result["intent"] == "CUSTOMIZE_FLASHCARD_SET"
    assert result["suggested_set"] is None
    assert "chọn số lượng thẻ" in result["reply"]


def test_flashcard_search_intent_and_keywords(monkeypatch):
    from app.chatbot.chat_service import _is_flashcard_search_query

    assert _is_flashcard_search_query("tìm hộ t 5 bộ thẻ chủ đề IT được học nhiều nhất") is True
    assert _is_flashcard_search_query("t cần tìm 5 bộ thẻ vật lý chủ đề nhiệt nhiều lượt học nhất") is True
    assert _is_flashcard_search_query("gợi ý học phần vật lý 12") is True
    assert _is_flashcard_search_query("tạo 10 thẻ chủ đề IT") is False
    assert _is_flashcard_search_query("tìm công thức vận tốc con lắc lò xo") is False
    assert _is_flashcard_search_query("giải thích định luật II Newton") is False

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setattr(settings, "GEMINI_PREMIUM_MODEL", "")
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", "")

    payload = {
        "session_title": "Tìm Bộ Thẻ Chủ Đề IT",
        "reply": "Chào bạn! Mình đã tìm thấy một số bộ thẻ phổ biến về chủ đề IT để bạn tham khảo.",
        "intent": "SEARCH_FLASHCARD_SETS",
        "suggested_set": {
            "search_mode": True,
            "search_query": "IT",
            "search_keywords": ["IT", "Java", "SQL", "React", "DSA"],
        },
    }

    async def fake_post(self, url, **kwargs):
        return _make_response(
            200,
            {"candidates": [{"content": {"parts": [{"text": json.dumps(payload, ensure_ascii=False)}]}}]},
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    result = asyncio.run(generate_emind_reply(user_prompt="tìm hộ t 5 bộ thẻ chủ đề IT được học nhiều nhất"))
    assert result["intent"] == "SEARCH_FLASHCARD_SETS"
    assert result["suggested_set"]["search_mode"] is True
    assert result["suggested_set"]["search_query"] == "IT"
    assert "Java" in result["suggested_set"]["search_keywords"]








