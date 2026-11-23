"""Inference service wrapping DktLstmModel for FastAPI endpoint /dkt/predict."""

import logging
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import torch

from app.core.config import settings
from app.dkt.model import DktLstmModel, DktModelConfig
from app.dkt.schemas import (
    DktInteraction,
    DktModelInfoResponse,
    DktPredictRequest,
    DktPredictResponse,
)

logger = logging.getLogger(__name__)

_DEFAULT_NEUTRAL_MASTERY = 0.5000


class DktInferenceService:
    """Thread-safe PyTorch LSTM inference manager with graceful fallback."""

    def __init__(
        self,
        weights_path: Optional[str | Path] = None,
        max_seq_len: Optional[int] = None,
    ) -> None:
        self._weights_path = self._resolve_weights_path(weights_path or settings.DKT_WEIGHTS_PATH)
        self._max_seq_len = max(1, int(max_seq_len or settings.DKT_MAX_SEQ_LEN))
        self._device = torch.device("cpu")
        self._model: Optional[DktLstmModel] = None
        self._metrics: Dict[str, object] = {}
        self._weights_loaded: bool = False
        self._load_model()

    @staticmethod
    def _resolve_weights_path(raw_path: str | Path) -> Path:
        path = Path(raw_path)
        if path.is_absolute():
            return path
        # Resolve relative to ai-ml-service root directory
        service_root = Path(__file__).resolve().parents[2]
        return service_root / path

    def _load_model(self) -> None:
        if self._weights_path.exists():
            try:
                self._model, self._metrics = DktLstmModel.load_checkpoint(
                    self._weights_path, device=str(self._device)
                )
                self._weights_loaded = True
                logger.info(
                    "Loaded DKT LSTM checkpoint '%s' (version=%s, auc=%s)",
                    self._weights_path,
                    self._model.config.version_tag,
                    self._metrics.get("auc_score"),
                )
                return
            except Exception as exc:
                logger.warning(
                    "Failed to load DKT weights at '%s': %s. Initializing fallback model.",
                    self._weights_path,
                    exc,
                )
        else:
            logger.warning(
                "DKT weights file not found at '%s'. Run `python -m app.dkt.train` to generate weights.",
                self._weights_path,
            )

        self._model = DktLstmModel(DktModelConfig(version_tag="dkt-lstm-untrained-fallback"))
        self._model.to(self._device)
        self._model.eval()
        self._metrics = {}
        self._weights_loaded = False

    def reload_weights(self, weights_path: Optional[str | Path] = None) -> DktModelInfoResponse:
        if weights_path is not None:
            self._weights_path = self._resolve_weights_path(weights_path)
        self._load_model()
        return self.get_model_info()

    @property
    def model(self) -> DktLstmModel:
        assert self._model is not None
        return self._model

    def get_model_info(self) -> DktModelInfoResponse:
        cfg = self.model.config
        auc_raw = self._metrics.get("auc_score")
        loss_raw = self._metrics.get("val_loss")
        samples_raw = self._metrics.get("trained_samples_count", 0)
        trained_at_raw = self._metrics.get("trained_at")
        return DktModelInfoResponse(
            model_version=cfg.version_tag,
            architecture="PyTorch-LSTM-DKT",
            num_skills=cfg.num_skills,
            embed_dim=cfg.embed_dim,
            hidden_dim=cfg.hidden_dim,
            num_layers=cfg.num_layers,
            weights_loaded=self._weights_loaded,
            weights_path=str(self._weights_path),
            auc_score=float(auc_raw) if auc_raw is not None else None,
            val_loss=float(loss_raw) if loss_raw is not None else None,
            trained_samples_count=int(samples_raw) if samples_raw is not None else 0,
            trained_at=str(trained_at_raw) if trained_at_raw is not None else None,
        )

    def _build_card_slot_mapping(
        self,
        history: List[DktInteraction],
        target_card_ids: Optional[List[int]],
    ) -> Tuple[List[int], Dict[int, int]]:
        """Maps arbitrary flashcard IDs (or shared concept_tags) to deterministic DKT slots [0..M-1].

        Sorting unique card/concept keys guarantees identical slot assignment regardless of
        request ordering and eliminates collisions for sets up to `num_skills` cards.
        """
        num_skills = self.model.config.num_skills

        card_concept_map: Dict[int, str] = {}
        all_card_ids = set()

        for item in history:
            all_card_ids.add(item.card_id)
            if item.concept_tag and item.concept_tag.strip():
                card_concept_map[item.card_id] = item.concept_tag.strip().lower()

        if target_card_ids:
            for cid in target_card_ids:
                all_card_ids.add(cid)

        ordered_cards = sorted(all_card_ids)
        if not ordered_cards:
            return [], {}

        concept_to_slot: Dict[str, int] = {}
        card_to_slot: Dict[int, int] = {}
        next_slot = 0

        for cid in ordered_cards:
            concept = card_concept_map.get(cid)
            if concept is not None:
                if concept not in concept_to_slot:
                    concept_to_slot[concept] = next_slot % num_skills
                    next_slot += 1
                card_to_slot[cid] = concept_to_slot[concept]
            else:
                card_to_slot[cid] = next_slot % num_skills
                next_slot += 1

        return ordered_cards, card_to_slot

    def predict(self, request: DktPredictRequest) -> DktPredictResponse:
        start_time = time.perf_counter()

        ordered_cards, card_to_slot = self._build_card_slot_mapping(
            request.history, request.target_card_ids
        )

        # No cards to score at all
        if not ordered_cards:
            elapsed_ms = round((time.perf_counter() - start_time) * 1000.0, 3)
            return DktPredictResponse(
                user_id=request.user_id,
                set_id=request.set_id,
                mastery_scores={},
                overall_mastery=_DEFAULT_NEUTRAL_MASTERY,
                weak_card_ids=[],
                model_version=self.model.config.version_tag,
                inference_time_ms=elapsed_ms,
            )

        # Empty history -> return neutral prior 0.5000 for every target card
        if not request.history:
            mastery_scores = {cid: _DEFAULT_NEUTRAL_MASTERY for cid in ordered_cards}
            weak_card_ids = [
                cid for cid in ordered_cards if mastery_scores[cid] < request.weak_threshold
            ]
            elapsed_ms = round((time.perf_counter() - start_time) * 1000.0, 3)
            return DktPredictResponse(
                user_id=request.user_id,
                set_id=request.set_id,
                mastery_scores=mastery_scores,
                overall_mastery=_DEFAULT_NEUTRAL_MASTERY,
                weak_card_ids=weak_card_ids,
                model_version=self.model.config.version_tag,
                inference_time_ms=elapsed_ms,
            )

        # Truncate very long history to most recent interactions for bounded < 20ms latency
        recent_history = request.history[-self._max_seq_len :]
        encoded_tokens = [
            self.model.encode_interaction(card_to_slot[item.card_id], item.is_correct)
            for item in recent_history
        ]

        input_tensor = torch.tensor([encoded_tokens], dtype=torch.long, device=self._device)
        probs = self.model.predict_next_probs(input_tensor).squeeze(0).cpu().tolist()

        # Select which card IDs to return in mastery_scores
        output_cards = (
            sorted(set(request.target_card_ids))
            if request.target_card_ids
            else ordered_cards
        )
        mastery_scores: Dict[int, float] = {}
        for cid in output_cards:
            slot = card_to_slot[cid]
            prob = float(probs[slot])
            prob = min(max(prob, 0.0), 1.0)
            mastery_scores[cid] = round(prob, 4)

        overall_mastery = round(
            sum(mastery_scores.values()) / len(mastery_scores), 4
        )
        weak_card_ids = [
            cid
            for cid, score in sorted(mastery_scores.items(), key=lambda kv: (kv[1], kv[0]))
            if score < request.weak_threshold
        ]

        elapsed_ms = round((time.perf_counter() - start_time) * 1000.0, 3)
        return DktPredictResponse(
            user_id=request.user_id,
            set_id=request.set_id,
            mastery_scores=mastery_scores,
            overall_mastery=overall_mastery,
            weak_card_ids=weak_card_ids,
            model_version=self.model.config.version_tag,
            inference_time_ms=elapsed_ms,
        )


dkt_service = DktInferenceService()
