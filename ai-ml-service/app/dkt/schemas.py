from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class DktInteraction(BaseModel):
    """Một lượt tương tác học tập (q_t, a_t) của người học trong chuỗi thời gian."""

    card_id: int = Field(..., ge=1, description="ID của thẻ flashcard")
    is_correct: bool = Field(
        ..., description="Kết quả trả lời: True nếu nhớ/đúng (rating >= 3), False nếu quên/sai"
    )
    concept_tag: Optional[str] = Field(
        default=None,
        max_length=100,
        description="Nhãn khái niệm (tùy chọn, dùng gom nhóm các thẻ cùng kỹ năng)",
    )
    response_time_ms: Optional[int] = Field(
        default=None,
        ge=0,
        description="Thời gian phản hồi tính bằng mili-giây (tùy chọn)",
    )


class DktPredictRequest(BaseModel):
    """Payload yêu cầu suy luận mức độ nắm vững kiến thức DKT cho 1 người học trên 1 bộ thẻ."""

    user_id: int = Field(..., ge=1, description="ID người học")
    set_id: int = Field(..., ge=1, description="ID bộ thẻ flashcard")
    history: List[DktInteraction] = Field(
        default_factory=list,
        description="Chuỗi lịch sử tương tác sắp xếp theo thứ tự thời gian tăng dần",
    )
    target_card_ids: Optional[List[int]] = Field(
        default=None,
        description="Danh sách toàn bộ card_id cần dự đoán xác suất nắm vững (bao gồm thẻ chưa học)",
    )
    weak_threshold: float = Field(
        default=0.60,
        ge=0.0,
        le=1.0,
        description="Ngưỡng xác suất để gắn nhãn thẻ yếu (mặc định 0.60)",
    )


class DktPredictResponse(BaseModel):
    """Kết quả dự đoán DKT khớp trực tiếp với bảng dkt_knowledge_states trong PostgreSQL."""

    user_id: int
    set_id: int
    mastery_scores: Dict[int, float] = Field(
        default_factory=dict,
        description="Bản đồ {card_id: xác suất nắm vững y_hat trong [0.0, 1.0]}",
    )
    overall_mastery: float = Field(
        default=0.5,
        ge=0.0,
        le=1.0,
        description="Điểm thành thạo trung bình trên toàn bộ thẻ của bộ",
    )
    weak_card_ids: List[int] = Field(
        default_factory=list,
        description="Danh sách card_id có mastery < weak_threshold, sắp xếp từ yếu nhất đến mạnh hơn",
    )
    model_version: str = Field(..., description="Tag phiên bản mô hình DKT (vd: dkt-lstm-v1.0)")
    inference_time_ms: float = Field(
        default=0.0,
        ge=0.0,
        description="Thời gian suy luận PyTorch LSTM tính bằng mili-giây",
    )


class DktModelInfoResponse(BaseModel):
    """Thông tin siêu dữ liệu và chất lượng (AUC/Loss) của mô hình DKT đang nạp."""

    model_version: str
    architecture: str = "PyTorch-LSTM-DKT"
    num_skills: int
    embed_dim: int
    hidden_dim: int
    num_layers: int
    weights_loaded: bool
    weights_path: str
    auc_score: Optional[float] = None
    val_loss: Optional[float] = None
    trained_samples_count: int = 0
    trained_at: Optional[str] = None
