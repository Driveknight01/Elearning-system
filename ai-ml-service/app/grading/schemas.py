from typing import Literal
from pydantic import BaseModel, Field


class GradeSemanticRequest(BaseModel):
    user_answer: str = Field(..., description="Câu trả lời người dùng nhập")
    expected_answer: str = Field(..., description="Đáp án chuẩn của thẻ")
    grading_mode: Literal["strict", "moderate", "relaxed"] = Field(
        default="moderate",
        description="Mức độ chấm: strict | moderate | relaxed",
    )


class GradeSemanticResponse(BaseModel):
    verdict: Literal["EXACT", "CLOSE_ENOUGH", "WRONG"]
    similarity: float = Field(..., ge=0.0, le=1.0)
    model_used: str
