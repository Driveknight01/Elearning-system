from pathlib import Path

import numpy as np
import pytest
import torch
from fastapi.testclient import TestClient

from app.dkt.model import DktLstmModel, DktModelConfig
from app.dkt.schemas import DktInteraction, DktPredictRequest
from app.dkt.service import DktInferenceService
from app.dkt.train import (
    compute_roc_auc,
    generate_synthetic_dataset,
    load_sequences_from_csv,
    train_dkt_model,
)
from main import app

client = TestClient(app)


def test_dkt_model_forward_and_checkpoint_roundtrip(tmp_path: Path):
    cfg = DktModelConfig(num_skills=16, embed_dim=16, hidden_dim=32, version_tag="test-v1")
    model = DktLstmModel(cfg)

    assert model.encode_interaction(0, False) == 0
    assert model.encode_interaction(0, True) == 16
    assert model.encode_interaction(15, True) == 31
    with pytest.raises(ValueError):
        model.encode_interaction(16, True)

    tokens = torch.tensor([[0, 16, 1, 17], [2, 18, cfg.padding_idx, cfg.padding_idx]], dtype=torch.long)
    lengths = torch.tensor([4, 2], dtype=torch.long)
    logits = model(tokens, lengths)
    assert logits.shape == (2, 4, 16)

    probs = model.predict_next_probs(tokens[:1])
    assert probs.shape == (1, 16)
    assert torch.all((probs > 0.0) & (probs < 1.0))

    ckpt = tmp_path / "test_dkt.pt"
    model.save_checkpoint(ckpt, metrics={"auc_score": 0.85, "val_loss": 0.42})
    loaded_model, metrics = DktLstmModel.load_checkpoint(ckpt)
    assert loaded_model.config.version_tag == "test-v1"
    assert metrics["auc_score"] == 0.85
    assert torch.allclose(probs, loaded_model.predict_next_probs(tokens[:1]), atol=1e-6)


def test_compute_roc_auc_exact():
    assert compute_roc_auc(np.array([0, 0, 1, 1]), np.array([0.1, 0.2, 0.8, 0.9])) == pytest.approx(1.0)
    assert compute_roc_auc(np.array([0, 0, 1, 1]), np.array([0.9, 0.8, 0.2, 0.1])) == pytest.approx(0.0)
    assert compute_roc_auc(np.array([0, 1, 0, 1]), np.array([0.5, 0.5, 0.5, 0.5])) == pytest.approx(0.5)


def test_csv_loader_and_mini_training_pipeline(tmp_path: Path):
    csv_file = tmp_path / "learning_logs.csv"
    csv_file.write_text(
        "user_id,set_id,card_id,is_correct,reviewed_at\n"
        "1,10,501,false,2026-11-23T08:00:00Z\n"
        "1,10,501,true,2026-11-23T08:05:00Z\n"
        "1,10,502,true,2026-11-23T08:06:00Z\n"
        "2,10,501,true,2026-11-23T09:00:00Z\n"
        "2,10,502,false,2026-11-23T09:02:00Z\n",
        encoding="utf-8",
    )
    loaded = load_sequences_from_csv(csv_file, num_skills=16)
    assert len(loaded) == 2
    assert loaded[0] == [(0, 0), (0, 1), (1, 1)]

    synth = generate_synthetic_dataset(num_sequences=240, num_skills=16, min_seq_len=16, max_seq_len=28, seed=7)
    assert len(synth) == 240
    for seq in synth:
        for q, a in seq:
            assert 0 <= q < 16
            assert a in (0, 1)

    out_ckpt = tmp_path / "mini_dkt.pt"
    result = train_dkt_model(
        sequences=synth,
        config=DktModelConfig(num_skills=16, embed_dim=16, hidden_dim=32, version_tag="mini-v1"),
        output_path=out_ckpt,
        epochs=10,
        batch_size=32,
        learning_rate=5e-3,
        verbose=False,
    )
    assert out_ckpt.exists()
    assert result["auc_score"] > 0.65
    assert result["trained_samples_count"] > 2000


def test_pretrained_dkt_checkpoint_and_pedagogical_behavior():
    service = DktInferenceService()
    info = service.get_model_info()
    assert info.weights_loaded is True
    assert info.model_version == "dkt-lstm-v1.0"
    assert info.auc_score is not None and info.auc_score >= 0.80

    # Card 990001 answered correctly 4 times vs Card 990002 answered wrong 4 times + unseen 990003
    req = DktPredictRequest(
        user_id=7,
        set_id=42,
        history=[
            DktInteraction(card_id=990001, is_correct=True),
            DktInteraction(card_id=990002, is_correct=False),
            DktInteraction(card_id=990001, is_correct=True),
            DktInteraction(card_id=990002, is_correct=False),
            DktInteraction(card_id=990001, is_correct=True),
            DktInteraction(card_id=990002, is_correct=False),
            DktInteraction(card_id=990001, is_correct=True),
            DktInteraction(card_id=990002, is_correct=False),
        ],
        target_card_ids=[990001, 990002, 990003],
        weak_threshold=0.60,
    )
    res = service.predict(req)

    assert set(res.mastery_scores.keys()) == {990001, 990002, 990003}
    assert res.mastery_scores[990001] > 0.75
    assert res.mastery_scores[990002] < 0.40
    assert res.mastery_scores[990001] > res.mastery_scores[990003] > res.mastery_scores[990002]
    assert 990002 in res.weak_card_ids
    assert 990001 not in res.weak_card_ids
    assert 0.0 <= res.overall_mastery <= 1.0


def test_dkt_empty_history_and_concept_grouping():
    service = DktInferenceService()

    # Empty history -> neutral prior 0.5000
    empty_res = service.predict(
        DktPredictRequest(user_id=1, set_id=2, history=[], target_card_ids=[10, 20])
    )
    assert empty_res.mastery_scores == {10: 0.5, 20: 0.5}
    assert empty_res.overall_mastery == 0.5
    assert empty_res.weak_card_ids == [10, 20]

    # Shared concept_tag -> same mastery score
    grouped_res = service.predict(
        DktPredictRequest(
            user_id=1,
            set_id=2,
            history=[
                DktInteraction(card_id=10, is_correct=True, concept_tag="OSI_Layer"),
                DktInteraction(card_id=11, is_correct=True, concept_tag="osi_layer"),
                DktInteraction(card_id=12, is_correct=False, concept_tag="TCP_Handshake"),
            ],
        )
    )
    assert grouped_res.mastery_scores[10] == grouped_res.mastery_scores[11]
    assert grouped_res.mastery_scores[10] > grouped_res.mastery_scores[12]


def test_dkt_api_endpoints_and_validation():
    info_resp = client.get("/dkt/model-info")
    assert info_resp.status_code == 200
    info_data = info_resp.json()
    assert info_data["weights_loaded"] is True
    assert info_data["num_skills"] == 64

    predict_resp = client.post(
        "/dkt/predict",
        json={
            "user_id": 12,
            "set_id": 5,
            "history": [
                {"card_id": 101, "is_correct": True},
                {"card_id": 102, "is_correct": False},
                {"card_id": 101, "is_correct": True},
                {"card_id": 102, "is_correct": False},
            ],
            "target_card_ids": [101, 102, 103],
        },
    )
    assert predict_resp.status_code == 200
    data = predict_resp.json()
    assert data["user_id"] == 12
    assert data["set_id"] == 5
    assert data["model_version"] == "dkt-lstm-v1.0"
    assert data["mastery_scores"]["101"] > data["mastery_scores"]["102"]
    assert 102 in data["weak_card_ids"]
    assert data["inference_time_ms"] >= 0.0

    # Invalid payload (weak_threshold > 1.0)
    bad_resp = client.post(
        "/dkt/predict",
        json={"user_id": 1, "set_id": 1, "history": [], "weak_threshold": 1.5},
    )
    assert bad_resp.status_code == 422
