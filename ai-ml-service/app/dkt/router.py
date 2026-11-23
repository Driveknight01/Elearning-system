from fastapi import APIRouter

from app.dkt.schemas import (
    DktModelInfoResponse,
    DktPredictRequest,
    DktPredictResponse,
)
from app.dkt.service import dkt_service

router = APIRouter(prefix="/dkt", tags=["Deep Knowledge Tracing"])


@router.post("/predict", response_model=DktPredictResponse)
async def predict_mastery(request: DktPredictRequest) -> DktPredictResponse:
    """
    Suy luận xác suất nắm vững kiến thức y_hat ∈ [0, 1] cho từng thẻ flashcard
    bằng mô hình PyTorch LSTM Deep Knowledge Tracing (DKT).
    """
    return dkt_service.predict(request)


@router.get("/model-info", response_model=DktModelInfoResponse)
async def get_model_info() -> DktModelInfoResponse:
    """Trả về thông tin phiên bản, kiến trúc và chỉ số AUC/Loss của mô hình DKT hiện tại."""
    return dkt_service.get_model_info()
