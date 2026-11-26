from fastapi import APIRouter

from app.grading.schemas import GradeSemanticRequest, GradeSemanticResponse
from app.grading.service import grade_semantic

router = APIRouter(prefix="/api/ai/grading", tags=["Semantic Grading"])


@router.post("/semantic", response_model=GradeSemanticResponse)
async def check_semantic_answer(payload: GradeSemanticRequest):
    """Chấm đáp án tự luận theo độ tương đồng ngữ nghĩa (Multilingual Embedding)."""
    verdict, similarity, model_used = grade_semantic(
        user_answer=payload.user_answer,
        expected_answer=payload.expected_answer,
        grading_mode=payload.grading_mode,
    )
    return GradeSemanticResponse(
        verdict=verdict,
        similarity=similarity,
        model_used=model_used,
    )
