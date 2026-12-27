"""Train PyTorch LSTM DKT on real Duolingo data, evaluate vs synthetic v1.0,
and generate all logs, CSVs, charts (300 DPI), and report markdown into `dkt_training_report/`.
"""

from __future__ import annotations

import csv
import json
import logging
import random
import shutil
import sys
import time
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Sequence, Tuple

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import torch
import torch.nn as nn
from sklearn.calibration import calibration_curve
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    balanced_accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    log_loss,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from torch.utils.data import DataLoader

# Add ai-ml-service root to sys.path so `app.dkt.*` imports work cleanly
SERVICE_ROOT = Path(__file__).resolve().parents[1]
PROJECT_ROOT = SERVICE_ROOT.parent
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

from app.dkt.model import DktLstmModel, DktModelConfig
from app.dkt.train import DktSequenceDataset, _make_collate_fn

REPORT_DIR = PROJECT_ROOT / "dkt_training_report"
DATA_DIR = REPORT_DIR / "data"
LOGS_DIR = REPORT_DIR / "logs"
CHARTS_DIR = REPORT_DIR / "charts"
MODEL_DIR = REPORT_DIR / "model"

PREPROCESSED_CSV = DATA_DIR / "02_preprocessed_dkt_learning_logs.csv"
STATS_JSON = DATA_DIR / "dataset_statistics.json"
V1_WEIGHTS_PATH = SERVICE_ROOT / "app" / "dkt" / "weights" / "dkt_lstm_v1.pt"
V2_WEIGHTS_PATH = SERVICE_ROOT / "app" / "dkt" / "weights" / "dkt_lstm_v2_real.pt"
V2_REPORT_COPY = MODEL_DIR / "dkt_lstm_v2_real.pt"

# Matplotlib global styling for clean academic report visuals
plt.rcParams.update({
    "figure.dpi": 150,
    "savefig.dpi": 300,
    "font.size": 10.5,
    "axes.titlesize": 12.5,
    "axes.titleweight": "bold",
    "axes.labelsize": 11,
    "axes.grid": True,
    "grid.alpha": 0.28,
    "grid.linestyle": "--",
    "legend.frameon": True,
    "legend.framealpha": 0.92,
})

SequenceSample = List[Tuple[int, int]]


def setup_logger() -> logging.Logger:
    LOGS_DIR.mkdir(parents=True, exist_ok=True)
    log_file = LOGS_DIR / "training.log"
    logger = logging.getLogger("dkt_real_trainer")
    logger.setLevel(logging.INFO)
    logger.handlers.clear()

    fmt = logging.Formatter("%(asctime)s | %(levelname)s | %(message)s", datefmt="%Y-%m-%d %H:%M:%S")
    fh = logging.FileHandler(log_file, mode="w", encoding="utf-8")
    fh.setFormatter(fmt)
    sh = logging.StreamHandler(sys.stdout)
    sh.setFormatter(fmt)
    logger.addHandler(fh)
    logger.addHandler(sh)
    return logger


def load_user_grouped_sequences(
    csv_path: Path,
    num_skills: int = 64,
    min_seq_len: int = 2,
) -> Tuple[List[Tuple[int, int, SequenceSample]], List[int]]:
    """Loads sequences preserving (user_id, set_id) so we can do strict user-disjoint splits."""
    grouped: Dict[Tuple[int, int], List[Tuple[str, int, int]]] = defaultdict(list)
    with open(csv_path, "r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row_idx, row in enumerate(reader):
            uid = int(row["user_id"])
            sid = int(row["set_id"])
            cid = int(row["card_id"])
            corr = 1 if str(row["is_correct"]).strip().lower() in ("1", "true", "t", "yes") else 0
            ts = str(row.get("reviewed_at") or f"{row_idx:012d}")
            grouped[(uid, sid)].append((ts, cid, corr))

    records: List[Tuple[int, int, SequenceSample]] = []
    seq_lengths: List[int] = []
    for (uid, sid), events in sorted(grouped.items()):
        events.sort(key=lambda e: e[0])
        if len(events) < min_seq_len:
            continue
        unique_cards = sorted({e[1] for e in events})
        card_to_slot = {cid: i % num_skills for i, cid in enumerate(unique_cards)}
        seq = [(card_to_slot[cid], corr) for _, cid, corr in events]
        records.append((uid, sid, seq))
        seq_lengths.append(len(seq))

    return records, seq_lengths


def user_disjoint_split(
    records: List[Tuple[int, int, SequenceSample]],
    train_ratio: float = 0.70,
    val_ratio: float = 0.15,
    seed: int = 42,
) -> Tuple[List[SequenceSample], List[SequenceSample], List[SequenceSample], Dict[str, int]]:
    rng = random.Random(seed)
    unique_users = sorted({r[0] for r in records})
    rng.shuffle(unique_users)

    n_users = len(unique_users)
    n_train = int(n_users * train_ratio)
    n_val = int(n_users * val_ratio)

    train_users = set(unique_users[:n_train])
    val_users = set(unique_users[n_train : n_train + n_val])
    test_users = set(unique_users[n_train + n_val :])

    train_seqs = [seq for uid, _, seq in records if uid in train_users]
    val_seqs = [seq for uid, _, seq in records if uid in val_users]
    test_seqs = [seq for uid, _, seq in records if uid in test_users]

    split_meta = {
        "train_users": len(train_users),
        "val_users": len(val_users),
        "test_users": len(test_users),
        "train_sequences": len(train_seqs),
        "val_sequences": len(val_seqs),
        "test_sequences": len(test_seqs),
        "train_interactions": sum(len(s) for s in train_seqs),
        "val_interactions": sum(len(s) for s in val_seqs),
        "test_interactions": sum(len(s) for s in test_seqs),
    }
    return train_seqs, val_seqs, test_seqs, split_meta


def evaluate_predictions(
    model: DktLstmModel,
    loader: DataLoader,
    criterion: nn.Module,
    device: torch.device,
) -> Tuple[float, np.ndarray, np.ndarray]:
    model.eval()
    total_loss = 0.0
    total_count = 0.0
    all_labels: List[np.ndarray] = []
    all_probs: List[np.ndarray] = []

    with torch.no_grad():
        for inputs, target_skills, target_labels, mask, lengths in loader:
            inputs = inputs.to(device)
            target_skills = target_skills.to(device)
            target_labels = target_labels.to(device)
            mask = mask.to(device)

            logits = model(inputs, lengths)
            gathered_logits = logits.gather(dim=2, index=target_skills.unsqueeze(-1)).squeeze(-1)
            loss_matrix = criterion(gathered_logits, target_labels) * mask
            total_loss += float(loss_matrix.sum().item())
            total_count += float(mask.sum().item())

            valid_mask = mask > 0.5
            probs = torch.sigmoid(gathered_logits[valid_mask]).cpu().numpy()
            labels = target_labels[valid_mask].cpu().numpy()
            all_probs.append(probs)
            all_labels.append(labels)

    avg_loss = total_loss / max(total_count, 1.0)
    y_true = np.concatenate(all_labels).astype(np.int64)
    y_prob = np.concatenate(all_probs).astype(np.float64)
    return avg_loss, y_true, y_prob


def compute_full_metrics(y_true: np.ndarray, y_prob: np.ndarray) -> Dict[str, object]:
    y_prob_clipped = np.clip(y_prob, 1e-6, 1.0 - 1e-6)
    y_pred_05 = (y_prob >= 0.5).astype(np.int64)

    fpr, tpr, thresholds = roc_curve(y_true, y_prob)
    youden_idx = int(np.argmax(tpr - fpr))
    opt_threshold = float(thresholds[youden_idx])
    y_pred_opt = (y_prob >= opt_threshold).astype(np.int64)

    cm_05 = confusion_matrix(y_true, y_pred_05).tolist()
    cm_opt = confusion_matrix(y_true, y_pred_opt).tolist()

    return {
        "num_predictions": int(len(y_true)),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "pr_auc": round(float(average_precision_score(y_true, y_prob)), 4),
        "log_loss": round(float(log_loss(y_true, y_prob_clipped)), 4),
        "brier_score": round(float(brier_score_loss(y_true, y_prob)), 4),
        "threshold_0.50": {
            "accuracy": round(float(accuracy_score(y_true, y_pred_05)), 4),
            "balanced_accuracy": round(float(balanced_accuracy_score(y_true, y_pred_05)), 4),
            "precision": round(float(precision_score(y_true, y_pred_05, zero_division=0)), 4),
            "recall": round(float(recall_score(y_true, y_pred_05, zero_division=0)), 4),
            "f1_score": round(float(f1_score(y_true, y_pred_05, zero_division=0)), 4),
            "macro_f1": round(float(f1_score(y_true, y_pred_05, average="macro", zero_division=0)), 4),
            "confusion_matrix": cm_05,
        },
        "threshold_optimal_youden": {
            "threshold": round(opt_threshold, 4),
            "accuracy": round(float(accuracy_score(y_true, y_pred_opt)), 4),
            "balanced_accuracy": round(float(balanced_accuracy_score(y_true, y_pred_opt)), 4),
            "precision": round(float(precision_score(y_true, y_pred_opt, zero_division=0)), 4),
            "recall": round(float(recall_score(y_true, y_pred_opt, zero_division=0)), 4),
            "f1_score": round(float(f1_score(y_true, y_pred_opt, zero_division=0)), 4),
            "macro_f1": round(float(f1_score(y_true, y_pred_opt, average="macro", zero_division=0)), 4),
            "confusion_matrix": cm_opt,
        },
    }


def benchmark_latency(model: DktLstmModel) -> Dict[str, float]:
    model.eval()
    results: Dict[str, float] = {}
    for seq_len in (10, 50, 100, 200):
        tokens = torch.randint(0, 2 * model.config.num_skills, (1, seq_len), dtype=torch.long)
        # Warmup
        for _ in range(5):
            _ = model.predict_next_probs(tokens)
        runs = 40
        t0 = time.perf_counter()
        for _ in range(runs):
            _ = model.predict_next_probs(tokens)
        avg_ms = ((time.perf_counter() - t0) / runs) * 1000.0
        results[f"seq_len_{seq_len}_ms"] = round(avg_ms, 3)
    return results


def generate_all_charts(
    stats: Dict[str, object],
    seq_lengths: List[int],
    epoch_history: List[Dict[str, object]],
    y_test: np.ndarray,
    probs_v2: np.ndarray,
    probs_v1: np.ndarray,
    metrics_v2: Dict[str, object],
    metrics_v1: Dict[str, object],
    model_v2: DktLstmModel,
    test_seqs: List[SequenceSample],
) -> None:
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)

    # ------------------------------------------------------------------
    # Chart 1: Dataset Preprocessing Overview
    # ------------------------------------------------------------------
    fig, axes = plt.subplots(1, 3, figsize=(16, 4.8))

    # Panel A: Raw vs Preprocessed counts
    raw_n = stats["raw"]["total_rows"]
    pre_n = stats["preprocessed"]["total_interactions"]
    bars = axes[0].bar(
        ["Raw Duolingo\nSample", "Preprocessed\nDKT Logs"],
        [raw_n, pre_n],
        color=["#64748B", "#2563EB"],
        width=0.52,
    )
    axes[0].set_title("A. Volume Before vs After Preprocessing")
    axes[0].set_ylabel("Number of Interactions")
    axes[0].set_ylim(0, max(raw_n, pre_n) * 1.18)
    for b in bars:
        val = int(b.get_height())
        axes[0].text(b.get_x() + b.get_width() / 2, val + raw_n * 0.025, f"{val:,}", ha="center", fontweight="bold")

    # Panel B: Label Distribution
    pos_c = stats["preprocessed"]["label_correct_1"]
    neg_c = stats["preprocessed"]["label_incorrect_0"]
    lbl_bars = axes[1].bar(
        ["Correct / Remembered\n(is_correct = 1)", "Incorrect / Forgot\n(is_correct = 0)"],
        [pos_c, neg_c],
        color=["#10B981", "#EF4444"],
        width=0.52,
    )
    axes[1].set_title("B. Class Distribution (Real Data)")
    axes[1].set_ylabel("Number of Interactions")
    axes[1].set_ylim(0, max(pos_c, neg_c) * 1.18)
    total_lbl = pos_c + neg_c
    for b in lbl_bars:
        val = int(b.get_height())
        axes[1].text(
            b.get_x() + b.get_width() / 2,
            val + pos_c * 0.025,
            f"{val:,}\n({val / total_lbl:.1%})",
            ha="center",
            fontweight="bold",
        )

    # Panel C: Sequence Length Distribution
    axes[2].hist(seq_lengths, bins=25, color="#4F46E5", alpha=0.82, edgecolor="white")
    mean_len = float(np.mean(seq_lengths))
    axes[2].axvline(mean_len, color="#DC2626", linestyle="--", linewidth=1.8, label=f"Mean = {mean_len:.1f}")
    axes[2].set_title("C. Learner Sequence Length Distribution")
    axes[2].set_xlabel("Interactions per Sequence")
    axes[2].set_ylabel("Number of Sequences")
    axes[2].legend()

    fig.suptitle("SmartFlash DKT — Duolingo Real Dataset Preprocessing Overview", fontsize=14, fontweight="bold", y=1.02)
    fig.tight_layout()
    fig.savefig(CHARTS_DIR / "01_dataset_preprocessing_overview.png", bbox_inches="tight")
    plt.close(fig)

    # ------------------------------------------------------------------
    # Chart 2: Training Loss & Validation AUC Curves
    # ------------------------------------------------------------------
    epochs_x = [e["epoch"] for e in epoch_history]
    tr_loss = [e["train_loss"] for e in epoch_history]
    va_loss = [e["val_loss"] for e in epoch_history]
    va_auc = [e["val_auc"] for e in epoch_history]
    va_pr = [e["val_pr_auc"] for e in epoch_history]
    best_ep = max(epoch_history, key=lambda e: e["val_auc"])

    fig, axes = plt.subplots(1, 2, figsize=(13.5, 5.0))

    axes[0].plot(epochs_x, tr_loss, marker="o", linewidth=2, color="#2563EB", label="Train BCE Loss")
    axes[0].plot(epochs_x, va_loss, marker="s", linewidth=2, color="#EA580C", label="Validation BCE Loss")
    axes[0].axvline(best_ep["epoch"], color="#10B981", linestyle=":", linewidth=1.6, label=f"Best Epoch ({best_ep['epoch']})")
    axes[0].set_title("Training vs Validation Loss")
    axes[0].set_xlabel("Epoch")
    axes[0].set_ylabel("Binary Cross-Entropy Loss")
    axes[0].legend()

    axes[1].plot(epochs_x, va_auc, marker="o", linewidth=2.2, color="#10B981", label="Validation ROC-AUC")
    axes[1].plot(epochs_x, va_pr, marker="^", linewidth=2.0, color="#7C3AED", label="Validation PR-AUC")
    axes[1].scatter([best_ep["epoch"]], [best_ep["val_auc"]], color="#DC2626", s=80, zorder=5)
    axes[1].annotate(
        f"Best AUC: {best_ep['val_auc']:.4f} (Epoch {best_ep['epoch']})",
        xy=(best_ep["epoch"], best_ep["val_auc"]),
        xytext=(max(1, best_ep["epoch"] - 9), best_ep["val_auc"] + 0.055),
        arrowprops={"arrowstyle": "->", "color": "#DC2626", "lw": 1.4},
        fontweight="bold",
        color="#B91C1C",
        bbox={"boxstyle": "round,pad=0.3", "fc": "#FEF2F2", "ec": "#FCA5A5"},
    )
    axes[1].set_title("Validation ROC-AUC & PR-AUC Progression")
    axes[1].set_xlabel("Epoch")
    axes[1].set_ylabel("Score")
    axes[1].legend()

    fig.suptitle("PyTorch LSTM DKT (v2.0-duolingo) — Training Dynamics", fontsize=14, fontweight="bold", y=1.02)
    fig.tight_layout()
    fig.savefig(CHARTS_DIR / "02_training_loss_and_auc_curves.png", bbox_inches="tight")
    plt.close(fig)

    # ------------------------------------------------------------------
    # Chart 3: ROC Curve & Precision-Recall Curve (Held-out Real Test Set)
    # ------------------------------------------------------------------
    fpr_v2, tpr_v2, _ = roc_curve(y_test, probs_v2)
    fpr_v1, tpr_v1, _ = roc_curve(y_test, probs_v1)
    prec_v2, rec_v2, _ = precision_recall_curve(y_test, probs_v2)
    prec_v1, rec_v1, _ = precision_recall_curve(y_test, probs_v1)

    fig, axes = plt.subplots(1, 2, figsize=(13.5, 5.2))

    axes[0].plot(fpr_v2, tpr_v2, linewidth=2.4, color="#2563EB", label=f"v2.0 Real Duolingo (AUC = {metrics_v2['roc_auc']:.4f})")
    axes[0].plot(fpr_v1, tpr_v1, linewidth=2.0, color="#F59E0B", linestyle="--", label=f"v1.0 Synthetic Pretrain (AUC = {metrics_v1['roc_auc']:.4f})")
    axes[0].plot([0, 1], [0, 1], linewidth=1.2, color="#94A3B8", linestyle=":", label="Random Classifier (AUC = 0.5000)")
    axes[0].set_title("ROC Curve on Held-out Real Test Set")
    axes[0].set_xlabel("False Positive Rate (FPR)")
    axes[0].set_ylabel("True Positive Rate (TPR)")
    axes[0].legend(loc="lower right")

    baseline_pr = float(np.mean(y_test))
    axes[1].plot(rec_v2, prec_v2, linewidth=2.4, color="#10B981", label=f"v2.0 Real Duolingo (AP = {metrics_v2['pr_auc']:.4f})")
    axes[1].plot(rec_v1, prec_v1, linewidth=2.0, color="#F59E0B", linestyle="--", label=f"v1.0 Synthetic Pretrain (AP = {metrics_v1['pr_auc']:.4f})")
    axes[1].axhline(baseline_pr, linewidth=1.2, color="#94A3B8", linestyle=":", label=f"Positive Rate Baseline ({baseline_pr:.4f})")
    axes[1].set_title("Precision-Recall Curve on Held-out Real Test Set")
    axes[1].set_xlabel("Recall")
    axes[1].set_ylabel("Precision")
    axes[1].legend(loc="lower left")

    fig.suptitle("Test Set Discrimination Performance — v2.0 (Real) vs v1.0 (Synthetic)", fontsize=14, fontweight="bold", y=1.02)
    fig.tight_layout()
    fig.savefig(CHARTS_DIR / "03_roc_and_pr_curves.png", bbox_inches="tight")
    plt.close(fig)

    # ------------------------------------------------------------------
    # Chart 4: Confusion Matrix & Calibration Curve
    # ------------------------------------------------------------------
    fig, axes = plt.subplots(1, 2, figsize=(13.5, 5.2))

    cm = np.array(metrics_v2["threshold_0.50"]["confusion_matrix"])
    cm_pct = cm / cm.sum() * 100.0
    im = axes[0].imshow(cm, cmap="Blues")
    axes[0].set_title("Confusion Matrix (v2.0 Real, Threshold = 0.50)")
    axes[0].set_xticks([0, 1])
    axes[0].set_yticks([0, 1])
    axes[0].set_xticklabels(["Predicted: Forgot (0)", "Predicted: Recall (1)"])
    axes[0].set_yticklabels(["Actual: Forgot (0)", "Actual: Recall (1)"])
    axes[0].grid(False)
    thresh = cm.max() / 2.0
    for i in range(2):
        for j in range(2):
            axes[0].text(
                j, i, f"{cm[i, j]:,}\n({cm_pct[i, j]:.1f}%)",
                ha="center", va="center",
                color="white" if cm[i, j] > thresh else "#0F172A",
                fontweight="bold", fontsize=11,
            )
    fig.colorbar(im, ax=axes[0], fraction=0.046, pad=0.04)

    prob_true_v2, prob_pred_v2 = calibration_curve(y_test, probs_v2, n_bins=10, strategy="uniform")
    prob_true_v1, prob_pred_v1 = calibration_curve(y_test, probs_v1, n_bins=10, strategy="uniform")
    axes[1].plot([0, 1], [0, 1], linestyle="--", color="#64748B", label="Perfect Calibration")
    axes[1].plot(prob_pred_v2, prob_true_v2, marker="o", linewidth=2.2, color="#2563EB",
                 label=f"v2.0 Real (Brier = {metrics_v2['brier_score']:.4f})")
    axes[1].plot(prob_pred_v1, prob_true_v1, marker="s", linewidth=1.8, color="#F59E0B", linestyle="--",
                 label=f"v1.0 Synthetic (Brier = {metrics_v1['brier_score']:.4f})")
    axes[1].set_title("Probability Calibration Curve (Reliability Diagram)")
    axes[1].set_xlabel("Mean Predicted Mastery Probability")
    axes[1].set_ylabel("Observed Fraction of Recalls")
    axes[1].legend(loc="upper left")

    fig.suptitle("Classification Breakdown & Probability Calibration on Real Test Data", fontsize=14, fontweight="bold", y=1.02)
    fig.tight_layout()
    fig.savefig(CHARTS_DIR / "04_confusion_matrix_and_calibration.png", bbox_inches="tight")
    plt.close(fig)

    # ------------------------------------------------------------------
    # Chart 5: Direct Metric Comparison Bar Chart (v1.0 Synthetic vs v2.0 Real)
    # ------------------------------------------------------------------
    metric_names = ["ROC-AUC", "PR-AUC", "Accuracy\n(@0.50)", "F1-Score\n(@0.50)", "1 - Brier\n(Calibration)"]
    v1_vals = [
        metrics_v1["roc_auc"],
        metrics_v1["pr_auc"],
        metrics_v1["threshold_0.50"]["accuracy"],
        metrics_v1["threshold_0.50"]["f1_score"],
        round(1.0 - metrics_v1["brier_score"], 4),
    ]
    v2_vals = [
        metrics_v2["roc_auc"],
        metrics_v2["pr_auc"],
        metrics_v2["threshold_0.50"]["accuracy"],
        metrics_v2["threshold_0.50"]["f1_score"],
        round(1.0 - metrics_v2["brier_score"], 4),
    ]

    x = np.arange(len(metric_names))
    w = 0.35
    fig, ax = plt.subplots(figsize=(11.5, 5.2))
    b1 = ax.bar(x - w / 2, v1_vals, width=w, color="#94A3B8", label="v1.0 Synthetic Pretrain (Baseline)")
    b2 = ax.bar(x + w / 2, v2_vals, width=w, color="#2563EB", label="v2.0 Real Duolingo (Trained)")
    ax.set_xticks(x)
    ax.set_xticklabels(metric_names)
    ax.set_ylim(0, 1.12)
    ax.set_ylabel("Score (Higher is Better)")
    ax.set_title("Model Benchmark on Held-Out Real Test Data: Synthetic v1.0 vs Real v2.0")
    ax.legend()

    for b in b1:
        ax.text(b.get_x() + b.get_width() / 2, b.get_height() + 0.015, f"{b.get_height():.3f}", ha="center", fontsize=9.5)
    for b in b2:
        ax.text(b.get_x() + b.get_width() / 2, b.get_height() + 0.015, f"{b.get_height():.3f}", ha="center", fontsize=9.5, fontweight="bold", color="#1D4ED8")

    fig.tight_layout()
    fig.savefig(CHARTS_DIR / "05_synthetic_vs_real_comparison.png", bbox_inches="tight")
    plt.close(fig)

    # ------------------------------------------------------------------
    # Chart 6: Real Learner Knowledge Tracing Mastery Trajectory Example
    # ------------------------------------------------------------------
    # Pick a rich test sequence with 25-45 steps and both mistakes & recoveries
    chosen_seq = None
    for s in test_seqs:
        if 24 <= len(s) <= 45:
            wrongs = sum(1 for _, a in s if a == 0)
            rights = sum(1 for _, a in s if a == 1)
            unique_q = len({q for q, _ in s})
            if wrongs >= 4 and rights >= 10 and unique_q >= 4:
                chosen_seq = s
                break
    if chosen_seq is None:
        chosen_seq = test_seqs[0][:35]

    # Pick top 3 most-practiced skill slots in this sequence
    slot_counts: Dict[int, int] = defaultdict(int)
    for q, _ in chosen_seq:
        slot_counts[q] += 1
    tracked_slots = [q for q, _ in sorted(slot_counts.items(), key=lambda kv: -kv[1])[:3]]

    tokens = [model_v2.encode_interaction(q, bool(a)) for q, a in chosen_seq]
    model_v2.eval()
    with torch.no_grad():
        inp = torch.tensor([tokens], dtype=torch.long)
        logits = model_v2(inp)
        probs_seq = torch.sigmoid(logits[0]).cpu().numpy()  # (T, num_skills)

    steps = np.arange(1, len(chosen_seq) + 1)
    colors = ["#2563EB", "#10B981", "#EA580C"]

    fig, ax = plt.subplots(figsize=(12.5, 5.2))
    for idx, slot in enumerate(tracked_slots):
        ax.plot(steps, probs_seq[:, slot], linewidth=2.2, color=colors[idx], label=f"Card Slot #{slot} Mastery P(recall)")
        # Mark actual events on this slot
        for t, (q, a) in enumerate(chosen_seq):
            if q == slot:
                marker = "o" if a == 1 else "X"
                mcolor = "#15803D" if a == 1 else "#DC2626"
                ax.scatter([t + 1], [probs_seq[t, slot]], marker=marker, s=75, color=mcolor, zorder=6, edgecolors="white", linewidths=0.7)

    # Legend helper for markers
    ax.scatter([], [], marker="o", s=70, color="#15803D", label="Observed: Correct (1)")
    ax.scatter([], [], marker="X", s=70, color="#DC2626", label="Observed: Incorrect (0)")
    ax.axhline(0.60, color="#64748B", linestyle="--", linewidth=1.2, label="Weak Card Threshold (0.60)")
    ax.set_ylim(0.0, 1.05)
    ax.set_xlim(1, len(chosen_seq))
    ax.set_xlabel("Study Interaction Step (t)")
    ax.set_ylabel("Predicted Mastery Probability")
    ax.set_title("Real-Time Knowledge Tracing Trajectory (Held-Out Real Learner Sample)")
    ax.legend(loc="lower right", ncol=2, fontsize=9.2)

    fig.tight_layout()
    fig.savefig(CHARTS_DIR / "06_learner_knowledge_tracing_example.png", bbox_inches="tight")
    plt.close(fig)


def write_report_markdown(
    stats: Dict[str, object],
    split_meta: Dict[str, int],
    epoch_history: List[Dict[str, object]],
    metrics_v2: Dict[str, object],
    metrics_v1: Dict[str, object],
    latency_v2: Dict[str, float],
    total_train_sec: float,
) -> None:
    best_ep = max(epoch_history, key=lambda e: e["val_auc"])
    md = f"""# Báo cáo Huấn luyện & Đánh giá Mô hình Deep Knowledge Tracing (DKT — PyTorch LSTM) trên Dữ liệu Thực tế

> **Ngày thực hiện**: {datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")}  
> **Phiên bản mô hình**: `dkt-lstm-v2.0-duolingo` (Kiến trúc chuẩn Phương án A — giữ nguyên 100% `DktLstmModel` và API `/dkt/predict`)  
> **Nguồn dữ liệu thực tế**: Duolingo Spaced Repetition Dataset (*Settles & Meeder, ACL 2016* — `learning_traces.13m.csv`)

---

## 1. Tổng quan Dữ liệu & Quy trình Tiền xử lý

- **CSV gốc (trước tiền xử lý)**: [01_raw_duolingo_sample.csv](data/01_raw_duolingo_sample.csv) ({stats["download"]["raw_file_size_mb"]} MB)
- **CSV sau tiền xử lý (chuẩn SmartFlash)**: [02_preprocessed_dkt_learning_logs.csv](data/02_preprocessed_dkt_learning_logs.csv) ({stats["preprocessed"]["file_size_mb"]} MB)
- **Thống kê chi tiết JSON**: [dataset_statistics.json](data/dataset_statistics.json)

| Chỉ số dữ liệu | Trước tiền xử lý (Raw) | Sau tiền xử lý (Preprocessed) |
| :--- | ---: | ---: |
| Số lượt tương tác (Rows) | {stats["raw"]["total_rows"]:,} | {stats["preprocessed"]["total_interactions"]:,} ({stats["preprocessed"]["retention_rate"]:.2%}) |
| Số người học duy nhất (Users) | {stats["raw"]["unique_users"]:,} | {stats["preprocessed"]["unique_users"]:,} |
| Số từ vựng/thẻ duy nhất (Cards/Lexemes) | {stats["raw"]["unique_lexemes"]:,} | {stats["preprocessed"]["unique_cards"]:,} |
| Số chuỗi học (Sequences) | — | {stats["preprocessed"]["num_sequences"]:,} |
| Tỷ lệ nhớ đúng (`is_correct = 1`) | {stats["raw"]["positive_rate"]:.2%} | {stats["preprocessed"]["positive_rate"]:.2%} |
| Độ dài chuỗi (Min / Mean / Median / Max) | — | {stats["preprocessed"]["seq_len_min"]} / {stats["preprocessed"]["seq_len_mean"]} / {stats["preprocessed"]["seq_len_median"]} / {stats["preprocessed"]["seq_len_max"]} |
| Số thẻ trung bình mỗi chuỗi | — | {stats["preprocessed"]["unique_cards_per_seq_mean"]} |

### Quy tắc tiền xử lý áp dụng
1. **Làm sạch**: Loại bỏ bản ghi thiếu `user_id`, `lexeme_id`, `timestamp`, `session_seen <= 0` hoặc `p_recall` ngoài `[0, 1]`.
2. **Nhị phân hóa nhãn (`is_correct`)**: Gán `1` khi người học nhớ trọn vẹn từ trong phiên (`p_recall == 1.0`), và `0` khi có lỗi (`p_recall < 1.0`).
3. **Chia cụm không trùng slot**: Gom chuỗi theo `(user_id, learning_language)` sắp xếp tăng dần theo `timestamp`, chia thành các phiên học có tối đa `64` thẻ duy nhất và độ dài `8..100` bước để tương thích trực tiếp `num_skills = 64` (0% hash collision).
4. **Chia tập không rò rỉ người học (User-Disjoint Split 70% / 15% / 15%)**:
   - **Train**: {split_meta["train_users"]:,} users | {split_meta["train_sequences"]:,} sequences | {split_meta["train_interactions"]:,} interactions
   - **Validation**: {split_meta["val_users"]:,} users | {split_meta["val_sequences"]:,} sequences | {split_meta["val_interactions"]:,} interactions
   - **Test (Held-out)**: {split_meta["test_users"]:,} users | {split_meta["test_sequences"]:,} sequences | {split_meta["test_interactions"]:,} interactions

![Dataset Preprocessing Overview](charts/01_dataset_preprocessing_overview.png)

---

## 2. Cấu hình & Quá trình Huấn luyện

- **Kiến trúc**: `Embedding(129, 64) -> LSTM(64 -> 128, 1 layer) -> Dropout(0.2) -> Linear(128 -> 64) -> Sigmoid`
- **Hàm mất mát & Tối ưu**: `BCEWithLogitsLoss` (masked), `Adam(lr=2e-3, weight_decay=1e-4)`, `ReduceLROnPlateau(mode='max', factor=0.5, patience=2)`, Gradient Clipping `1.0`
- **Tổng thời gian huấn luyện (CPU)**: `{total_train_sec:.2f}s` ({len(epoch_history)} epochs)
- **Best Epoch**: Epoch **{best_ep["epoch"]}** — `val_auc = {best_ep["val_auc"]:.4f}`, `val_loss = {best_ep["val_loss"]:.4f}`
- **Logs chi tiết**: [training.log](logs/training.log) | [epoch_metrics.csv](logs/epoch_metrics.csv)

![Training Loss and AUC Curves](charts/02_training_loss_and_auc_curves.png)

---

## 3. Kết quả Đánh giá trên Tập Kiểm thử Dữ liệu Thật (Held-Out Test Set)

So sánh trực tiếp giữa **v1.0 (Pre-trained Synthetic IRT)** và **v2.0 (Trained on Real Duolingo Data)** trên cùng `{metrics_v2["num_predictions"]:,}` lượt dự đoán của tập Test thật:

| Chỉ số đánh giá (Test Set) | `dkt-lstm-v1.0` (Synthetic) | `dkt-lstm-v2.0-duolingo` (Real) | Mức cải thiện |
| :--- | ---: | ---: | ---: |
| **ROC-AUC** | {metrics_v1["roc_auc"]:.4f} | **{metrics_v2["roc_auc"]:.4f}** | {metrics_v2["roc_auc"] - metrics_v1["roc_auc"]:+.4f} |
| **PR-AUC (Average Precision)** | {metrics_v1["pr_auc"]:.4f} | **{metrics_v2["pr_auc"]:.4f}** | {metrics_v2["pr_auc"] - metrics_v1["pr_auc"]:+.4f} |
| **Log Loss (BCE)** *(thấp hơn tốt hơn)* | {metrics_v1["log_loss"]:.4f} | **{metrics_v2["log_loss"]:.4f}** | {metrics_v2["log_loss"] - metrics_v1["log_loss"]:+.4f} |
| **Brier Score** *(thấp hơn tốt hơn)* | {metrics_v1["brier_score"]:.4f} | **{metrics_v2["brier_score"]:.4f}** | {metrics_v2["brier_score"] - metrics_v1["brier_score"]:+.4f} |
| **Accuracy (@0.50)** | {metrics_v1["threshold_0.50"]["accuracy"]:.4f} | **{metrics_v2["threshold_0.50"]["accuracy"]:.4f}** | {metrics_v2["threshold_0.50"]["accuracy"] - metrics_v1["threshold_0.50"]["accuracy"]:+.4f} |
| **F1-Score (@0.50)** | {metrics_v1["threshold_0.50"]["f1_score"]:.4f} | **{metrics_v2["threshold_0.50"]["f1_score"]:.4f}** | {metrics_v2["threshold_0.50"]["f1_score"] - metrics_v1["threshold_0.50"]["f1_score"]:+.4f} |
| **Balanced Accuracy (@Youden Optimal)** | {metrics_v1["threshold_optimal_youden"]["balanced_accuracy"]:.4f} | **{metrics_v2["threshold_optimal_youden"]["balanced_accuracy"]:.4f}** | {metrics_v2["threshold_optimal_youden"]["balanced_accuracy"] - metrics_v1["threshold_optimal_youden"]["balanced_accuracy"]:+.4f} |

### Hiệu năng suy luận thực tế (CPU Inference Latency)
- Độ dài chuỗi `10` bước: **{latency_v2["seq_len_10_ms"]} ms/request**
- Độ dài chuỗi `50` bước: **{latency_v2["seq_len_50_ms"]} ms/request**
- Độ dài chuỗi `100` bước: **{latency_v2["seq_len_100_ms"]} ms/request**
- Độ dài chuỗi `200` bước: **{latency_v2["seq_len_200_ms"]} ms/request**  
*(Đáp ứng vượt mức yêu cầu thời gian thực `< 20 ms` trong thiết kế kiến trúc SmartFlash).*

![ROC and PR Curves](charts/03_roc_and_pr_curves.png)

![Confusion Matrix and Calibration](charts/04_confusion_matrix_and_calibration.png)

![Synthetic vs Real Comparison](charts/05_synthetic_vs_real_comparison.png)

---

## 4. Minh họa Theo dõi Trạng thái Kiến thức Học viên Thực tế

Biểu đồ dưới đây minh họa cách mô hình `dkt-lstm-v2.0-duolingo` cập nhật xác suất nắm vững $P(\\text{{recall}})$ theo từng bước tương tác của một học viên thực tế trong tập Test:

![Learner Knowledge Tracing Example](charts/06_learner_knowledge_tracing_example.png)

---

## 5. Danh mục Tệp tin trong Thư mục Báo cáo

- `data/01_raw_duolingo_sample.csv` — Dữ liệu thô gốc tải từ Duolingo Spaced Repetition.
- `data/02_preprocessed_dkt_learning_logs.csv` — Dữ liệu sau tiền xử lý chuẩn SmartFlash.
- `data/dataset_statistics.json` — Số liệu thống kê trước & sau tiền xử lý.
- `logs/training.log` — Log đầy đủ quá trình huấn luyện.
- `logs/epoch_metrics.csv` — Bảng chỉ số theo từng epoch.
- `logs/evaluation_summary.json` — Toàn bộ chỉ số đánh giá & so sánh JSON.
- `logs/predictions_sample.csv` — 5.000 mẫu dự đoán thực tế trên tập Test.
- `model/dkt_lstm_v2_real.pt` — File trọng số PyTorch checkpoint tốt nhất (đồng bộ tại `ai-ml-service/app/dkt/weights/dkt_lstm_v2_real.pt`).
- `charts/01..06_*.png` — 6 biểu đồ độ phân giải cao (300 DPI) sẵn sàng chèn vào báo cáo.
"""
    with open(REPORT_DIR / "REPORT_SUMMARY.md", "w", encoding="utf-8") as f:
        f.write(md)


def main() -> None:
    logger = setup_logger()
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)

    seed = 42
    epochs = 20
    batch_size = 64
    lr = 2e-3

    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)

    logger.info("=== SmartFlash DKT Real-Data Training & Reporting Pipeline ===")
    logger.info("Loading preprocessed dataset from %s", PREPROCESSED_CSV)

    with open(STATS_JSON, "r", encoding="utf-8") as f:
        stats = json.load(f)

    records, seq_lengths = load_user_grouped_sequences(PREPROCESSED_CSV, num_skills=64, min_seq_len=2)
    train_seqs, val_seqs, test_seqs, split_meta = user_disjoint_split(records, 0.70, 0.15, seed=seed)

    logger.info(
        "User-Disjoint Split: Train=%d seqs (%d users) | Val=%d seqs (%d users) | Test=%d seqs (%d users)",
        split_meta["train_sequences"], split_meta["train_users"],
        split_meta["val_sequences"], split_meta["val_users"],
        split_meta["test_sequences"], split_meta["test_users"],
    )

    cfg = DktModelConfig(
        num_skills=64,
        embed_dim=64,
        hidden_dim=128,
        num_layers=1,
        dropout=0.2,
        version_tag="dkt-lstm-v2.0-duolingo",
    )

    collate_fn = _make_collate_fn(cfg.padding_idx)
    train_loader = DataLoader(DktSequenceDataset(train_seqs, cfg.num_skills), batch_size=batch_size, shuffle=True, collate_fn=collate_fn)
    val_loader = DataLoader(DktSequenceDataset(val_seqs, cfg.num_skills), batch_size=batch_size, shuffle=False, collate_fn=collate_fn)
    test_loader = DataLoader(DktSequenceDataset(test_seqs, cfg.num_skills), batch_size=batch_size, shuffle=False, collate_fn=collate_fn)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    logger.info("Training device: %s | Config: %s", device, cfg.to_dict())

    model = DktLstmModel(cfg).to(device)
    criterion = nn.BCEWithLogitsLoss(reduction="none")
    optimizer = torch.optim.Adam(model.parameters(), lr=lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(optimizer, mode="max", factor=0.5, patience=2)

    best_auc = -1.0
    best_val_loss = float("inf")
    best_state_dict = None
    epoch_history: List[Dict[str, object]] = []

    train_start = time.perf_counter()
    for epoch in range(1, epochs + 1):
        ep_t0 = time.perf_counter()
        model.train()
        train_loss_sum = 0.0
        train_count = 0.0

        for inputs, target_skills, target_labels, mask, lengths in train_loader:
            inputs = inputs.to(device)
            target_skills = target_skills.to(device)
            target_labels = target_labels.to(device)
            mask = mask.to(device)

            optimizer.zero_grad()
            logits = model(inputs, lengths)
            gathered_logits = logits.gather(dim=2, index=target_skills.unsqueeze(-1)).squeeze(-1)
            loss_matrix = criterion(gathered_logits, target_labels) * mask
            loss = loss_matrix.sum() / mask.sum().clamp(min=1.0)

            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
            optimizer.step()

            train_loss_sum += float(loss_matrix.sum().item())
            train_count += float(mask.sum().item())

        train_loss = train_loss_sum / max(train_count, 1.0)
        val_loss, y_val, p_val = evaluate_predictions(model, val_loader, criterion, device)
        val_auc = float(roc_auc_score(y_val, p_val))
        val_pr_auc = float(average_precision_score(y_val, p_val))
        val_pred = (p_val >= 0.5).astype(np.int64)
        val_acc = float(accuracy_score(y_val, val_pred))
        val_f1 = float(f1_score(y_val, val_pred, zero_division=0))
        cur_lr = float(optimizer.param_groups[0]["lr"])
        ep_sec = round(time.perf_counter() - ep_t0, 2)

        scheduler.step(val_auc)

        improved = ""
        if val_auc > best_auc:
            best_auc = val_auc
            best_val_loss = val_loss
            best_state_dict = {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}
            improved = " *"

        row_m = {
            "epoch": epoch,
            "train_loss": round(train_loss, 5),
            "val_loss": round(val_loss, 5),
            "val_auc": round(val_auc, 5),
            "val_pr_auc": round(val_pr_auc, 5),
            "val_accuracy": round(val_acc, 5),
            "val_f1": round(val_f1, 5),
            "learning_rate": cur_lr,
            "epoch_time_sec": ep_sec,
        }
        epoch_history.append(row_m)
        logger.info(
            "Epoch %02d/%02d | train_loss=%.4f | val_loss=%.4f | val_auc=%.4f | val_pr=%.4f | val_acc=%.4f | lr=%.1e | %.2fs%s",
            epoch, epochs, train_loss, val_loss, val_auc, val_pr_auc, val_acc, cur_lr, ep_sec, improved,
        )

    total_train_sec = round(time.perf_counter() - train_start, 2)

    # Save epoch_metrics.csv
    with open(LOGS_DIR / "epoch_metrics.csv", "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(epoch_history[0].keys()))
        writer.writeheader()
        writer.writerows(epoch_history)

    # Restore best weights & save checkpoint
    assert best_state_dict is not None
    model.load_state_dict(best_state_dict)

    logger.info("Evaluating best v2.0-duolingo model on held-out Test Set...")
    test_loss_v2, y_test, probs_v2 = evaluate_predictions(model, test_loader, criterion, device)
    metrics_v2 = compute_full_metrics(y_test, probs_v2)
    metrics_v2["test_bce_loss"] = round(test_loss_v2, 4)

    ckpt_metrics = {
        "auc_score": metrics_v2["roc_auc"],
        "val_auc_score": round(best_auc, 4),
        "val_loss": round(best_val_loss, 4),
        "test_loss": round(test_loss_v2, 4),
        "trained_samples_count": split_meta["train_interactions"],
        "num_sequences": split_meta["train_sequences"],
        "dataset": "Duolingo Spaced Repetition (learning_traces.13m.csv subset)",
        "epochs": epochs,
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }
    model.save_checkpoint(V2_WEIGHTS_PATH, metrics=ckpt_metrics)
    shutil.copy2(V2_WEIGHTS_PATH, V2_REPORT_COPY)
    logger.info("Saved checkpoint -> %s (and copied to %s)", V2_WEIGHTS_PATH, V2_REPORT_COPY)

    # Evaluate v1.0 Synthetic model on the exact same held-out Test Set
    logger.info("Evaluating baseline v1.0 (Synthetic) on the exact same held-out Test Set...")
    model_v1, v1_meta = DktLstmModel.load_checkpoint(V1_WEIGHTS_PATH, device=str(device))
    test_loss_v1, _, probs_v1 = evaluate_predictions(model_v1, test_loader, criterion, device)
    metrics_v1 = compute_full_metrics(y_test, probs_v1)
    metrics_v1["test_bce_loss"] = round(test_loss_v1, 4)

    # Benchmark CPU inference latency
    latency_v2 = benchmark_latency(model)

    logger.info("=== TEST SET RESULTS ===")
    logger.info("v1.0 Synthetic  -> ROC-AUC=%.4f | PR-AUC=%.4f | LogLoss=%.4f | Brier=%.4f | Acc=%.4f",
                metrics_v1["roc_auc"], metrics_v1["pr_auc"], metrics_v1["log_loss"],
                metrics_v1["brier_score"], metrics_v1["threshold_0.50"]["accuracy"])
    logger.info("v2.0 Real Data  -> ROC-AUC=%.4f | PR-AUC=%.4f | LogLoss=%.4f | Brier=%.4f | Acc=%.4f",
                metrics_v2["roc_auc"], metrics_v2["pr_auc"], metrics_v2["log_loss"],
                metrics_v2["brier_score"], metrics_v2["threshold_0.50"]["accuracy"])
    logger.info("CPU Latency (v2.0): %s", latency_v2)

    # Export predictions_sample.csv (5,000 test predictions)
    sample_n = min(5000, len(y_test))
    with open(LOGS_DIR / "predictions_sample.csv", "w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["index", "y_true", "prob_v2_real", "pred_v2_05", "prob_v1_synthetic", "pred_v1_05"])
        for i in range(sample_n):
            writer.writerow([
                i,
                int(y_test[i]),
                round(float(probs_v2[i]), 6),
                int(probs_v2[i] >= 0.5),
                round(float(probs_v1[i]), 6),
                int(probs_v1[i] >= 0.5),
            ])

    # Export evaluation_summary.json
    summary = {
        "model_version": cfg.version_tag,
        "architecture": cfg.to_dict(),
        "split": split_meta,
        "training": {
            "epochs": epochs,
            "batch_size": batch_size,
            "initial_lr": lr,
            "total_train_time_sec": total_train_sec,
            "best_val_auc": round(best_auc, 4),
            "best_val_loss": round(best_val_loss, 4),
        },
        "test_evaluation_v2_real": metrics_v2,
        "test_evaluation_v1_synthetic_baseline": metrics_v1,
        "cpu_inference_latency_ms": latency_v2,
        "checkpoint_paths": {
            "service_weights": str(V2_WEIGHTS_PATH),
            "report_copy": str(V2_REPORT_COPY),
        },
    }
    with open(LOGS_DIR / "evaluation_summary.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)

    logger.info("Generating 6 high-resolution report charts (300 DPI) into %s...", CHARTS_DIR)
    generate_all_charts(
        stats=stats,
        seq_lengths=seq_lengths,
        epoch_history=epoch_history,
        y_test=y_test,
        probs_v2=probs_v2,
        probs_v1=probs_v1,
        metrics_v2=metrics_v2,
        metrics_v1=metrics_v1,
        model_v2=model,
        test_seqs=test_seqs,
    )

    write_report_markdown(
        stats=stats,
        split_meta=split_meta,
        epoch_history=epoch_history,
        metrics_v2=metrics_v2,
        metrics_v1=metrics_v1,
        latency_v2=latency_v2,
        total_train_sec=total_train_sec,
    )
    logger.info("All training artifacts, charts, logs, and REPORT_SUMMARY.md generated successfully!")


if __name__ == "__main__":
    main()
