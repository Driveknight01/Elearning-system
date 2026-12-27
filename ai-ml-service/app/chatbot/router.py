import json
from typing import List, Optional

from fastapi import APIRouter, File, Form, UploadFile
from pydantic import BaseModel, Field

from app.chatbot.chat_service import generate_emind_reply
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
    detected_term_lang: Optional[str] = None
    detected_def_lang: Optional[str] = None
    cards: List[SmartAssistCardItem] = Field(default_factory=list)


class SuggestedFlashcardSet(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    cards: List[CardItem] = Field(default_factory=list)
    search_mode: Optional[bool] = None
    search_query: Optional[str] = None
    search_keywords: List[str] = Field(default_factory=list)


class ChatHistoryItem(BaseModel):
    role: str
    content: str


class ChatMessageRequest(BaseModel):
    session_id: Optional[str] = None
    user_id: Optional[int] = None
    current_set_id: Optional[int] = None
    user_prompt: str
    set_title: Optional[str] = None
    cards: List[CardItem] = Field(default_factory=list)
    weak_terms: List[str] = Field(default_factory=list)
    history: List[ChatHistoryItem] = Field(default_factory=list)


class ChatMessageResponse(BaseModel):
    reply: str
    intent: str = Field(
        default="GENERAL_CHAT",
        description="'GENERAL_CHAT' hoặc 'GENERATE_FLASHCARD_SET'",
    )
    suggested_set: Optional[SuggestedFlashcardSet] = None
    session_title: Optional[str] = Field(
        default=None,
        description="Tiêu đề tóm tắt ngắn gọn (3-7 từ) cho thanh sidebar của cuộc trò chuyện",
    )


@router.post("/chat", response_model=ChatMessageResponse)
async def chat_with_tutor(request: ChatMessageRequest):
    """
    Endpoint gia sư AI EMind nhận ngữ cảnh học tập + lịch sử chat và gọi Gemini API.
    """
    result = await generate_emind_reply(
        user_prompt=request.user_prompt,
        history=[h.model_dump() for h in request.history],
        set_title=request.set_title,
        cards=[c.model_dump() for c in request.cards],
        weak_terms=request.weak_terms,
    )
    return ChatMessageResponse(**result)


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
