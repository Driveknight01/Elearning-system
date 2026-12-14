import json
from typing import List, Optional

from fastapi import APIRouter, File, Form, UploadFile
from pydantic import BaseModel, Field

from app.chatbot.smart_assist_service import generate_smart_assist_cards

router = APIRouter(prefix="/chatbot", tags=["AI Chatbot & Tutor"])


class CardItem(BaseModel):
    term: str
    definition: str


class SmartAssistCardItem(BaseModel):
    term: str
    definition: str
    image_url: Optional[str] = None
    target_index: Optional[int] = None


class SmartAssistGenerateResponse(BaseModel):
    model_used: str
    cards: List[SmartAssistCardItem] = Field(default_factory=list)


class SuggestedFlashcardSet(BaseModel):
    title: str
    description: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    cards: List[CardItem] = Field(default_factory=list)


class ChatMessageRequest(BaseModel):
    session_id: Optional[str] = None
    user_id: Optional[int] = None
    current_set_id: Optional[int] = None
    user_prompt: str


class ChatMessageResponse(BaseModel):
    reply: str
    intent: str = Field(
        default="GENERAL_CHAT",
        description="'GENERAL_CHAT' hoặc 'GENERATE_FLASHCARD_SET'",
    )
    suggested_set: Optional[SuggestedFlashcardSet] = None


@router.post("/chat", response_model=ChatMessageResponse)
async def chat_with_tutor(request: ChatMessageRequest):
    """
    Endpoint gia sư AI nhận ngữ cảnh và sinh bộ thẻ theo JSON schema.
    Sẽ được hoàn thiện ở task T4.1.
    """
    return ChatMessageResponse(
        reply="Xin chào! Tôi là trợ lý học tập SmartFlash AI. Tôi có thể giải thích bài học hoặc tạo bộ thẻ ôn tập cho bạn.",
        intent="GENERAL_CHAT",
        suggested_set=None,
    )


@router.post("/smart-assist/generate", response_model=SmartAssistGenerateResponse)
async def smart_assist_generate_cards(
    prompt: str = Form(default=""),
    model_tier: str = Form(default="standard"),
    title: str = Form(default=""),
    term_lang: str = Form(default=""),
    def_lang: str = Form(default=""),
    existing_terms_json: str = Form(default="[]"),
    selected_cards_json: str = Form(default="[]"),
    files: List[UploadFile] = File(default=[]),
):
    """
    Smart Assist endpoint (Gemini 3.5 Flash-Lite / Flash) nhận prompt + tài liệu đính kèm (DOCX, PDF, TXT, ảnh)
    hoặc danh sách thẻ được chọn để sửa/dịch, và trả về JSON để người dùng duyệt (Accept / Discard).
    """
    existing_terms: List[str] = []
    try:
        parsed = json.loads(existing_terms_json or "[]")
        if isinstance(parsed, list):
            existing_terms = [str(x) for x in parsed if x]
    except Exception:
        existing_terms = []

    selected_cards: List[dict] = []
    try:
        parsed_sel = json.loads(selected_cards_json or "[]")
        if isinstance(parsed_sel, list):
            selected_cards = [x for x in parsed_sel if isinstance(x, dict)]
    except Exception:
        selected_cards = []

    result = await generate_smart_assist_cards(
        prompt=prompt,
        model_tier=model_tier,
        title=title,
        term_lang=term_lang,
        def_lang=def_lang,
        existing_terms=existing_terms,
        selected_cards=selected_cards,
        files=files,
    )
    return SmartAssistGenerateResponse(**result)
