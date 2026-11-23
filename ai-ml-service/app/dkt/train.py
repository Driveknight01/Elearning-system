"""Training & weight-initialization pipeline for the PyTorch LSTM DKT model.

Supports two data sources:
1. Synthetic IRT + Dynamic Forgetting Learner Simulator (default for cold-start pre-training).
2. Real `learning_logs` CSV export (`user_id,set_id,card_id,is_correct,reviewed_at`) via `--csv`.

Usage (from `ai-ml-service/`):
    python -m app.dkt.train
    python -m app.dkt.train --epochs 25 --num-sequences 4000 --version-tag dkt-lstm-v1.0
    python -m app.dkt.train --csv path/to/learning_logs.csv --version-tag dkt-lstm-v2.0
"""

import argparse
import csv
import math
import random
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset

from app.dkt.model import DktLstmModel, DktModelConfig

SequenceSample = List[Tuple[int, int]]  # List of (skill_idx, is_correct_int)


def _sigmoid(x: float) -> float:
    return 1.0 / (1.0 + math.exp(-max(min(x, 20.0), -20.0)))


def generate_synthetic_dataset(
    num_sequences: int = 4800,
    num_skills: int = 64,
    min_seq_len: int = 24,
    max_seq_len: int = 56,
    seed: int = 42,
) -> List[SequenceSample]:
    """Generates realistic flashcard study interaction sequences using IRT + memory dynamics.

    Models multi-round flashcard sessions (typical set size 4..14 cards practiced over 3..5 rounds)
    with both contiguous prefix slots (0..K-1) and uniformly sampled subsets across [0..num_skills-1]
    so every slot receives strong per-card memory tracking signal.
    """
    rng = np.random.default_rng(seed)
    sequences: List[SequenceSample] = []

    for idx in range(num_sequences):
        theta = float(rng.normal(0.0, 1.0))
        seq_len = int(rng.integers(min_seq_len, max_seq_len + 1))

        # 50% contiguous prefix sets (0..K-1) + 50% random subsets covering all 64 slots
        max_k = min(14, num_skills)
        min_k = min(4, max_k)
        set_size = int(rng.integers(min_k, max_k + 1))
        if idx % 2 == 0:
            active_skills = np.arange(set_size, dtype=np.int64)
        else:
            active_skills = rng.choice(num_skills, size=set_size, replace=False)

        difficulties = rng.normal(0.0, 1.35, size=set_size)
        memory_state = theta - difficulties

        seq: SequenceSample = []
        last_missed_pos: Optional[int] = None

        for step in range(seq_len):
            if step < set_size:
                # First pass introduces cards across the set
                pos = step
            elif last_missed_pos is not None and rng.random() < 0.30:
                # Re-practice recently missed card (spaced repetition relearning)
                pos = last_missed_pos
            else:
                weakness_weights = np.array(
                    [1.0 - _sigmoid(float(m)) + 0.35 for m in memory_state], dtype=np.float64
                )
                weakness_weights /= weakness_weights.sum()
                pos = int(rng.choice(set_size, p=weakness_weights))

            skill_idx = int(active_skills[pos])
            base_prob = _sigmoid(float(memory_state[pos]))
            # Realistic 2% slip and 3% guess noise
            recall_prob = 0.03 + 0.95 * base_prob
            is_correct = 1 if rng.random() < recall_prob else 0

            seq.append((skill_idx, is_correct))

            # Gentle forgetting decay on unreviewed cards + strong update on reviewed card
            memory_state *= 0.99
            if is_correct == 1:
                memory_state[pos] = min(memory_state[pos] + 1.05, 5.0)
                if last_missed_pos == pos:
                    last_missed_pos = None
            else:
                memory_state[pos] = max(memory_state[pos] - 1.25, -5.0)
                last_missed_pos = pos

        sequences.append(seq)

    return sequences


def load_sequences_from_csv(
    csv_path: str | Path,
    num_skills: int = 64,
    min_seq_len: int = 2,
) -> List[SequenceSample]:
    """Loads interaction sequences exported from PostgreSQL `learning_logs`.

    Expected CSV columns: user_id, set_id, card_id, is_correct [, reviewed_at].
    """
    grouped: Dict[Tuple[str, str], List[Tuple[str, int, int]]] = defaultdict(list)
    with open(csv_path, mode="r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row_idx, row in enumerate(reader):
            user_id = str(row["user_id"]).strip()
            set_id = str(row.get("set_id", "0")).strip()
            card_id = int(row["card_id"])
            raw_correct = str(row["is_correct"]).strip().lower()
            is_correct = 1 if raw_correct in ("1", "true", "t", "yes") else 0
            timestamp = str(row.get("reviewed_at") or f"{row_idx:012d}")
            grouped[(user_id, set_id)].append((timestamp, card_id, is_correct))

    sequences: List[SequenceSample] = []
    for _, events in grouped.items():
        events.sort(key=lambda e: e[0])
        if len(events) < min_seq_len:
            continue
        unique_cards = sorted({e[1] for e in events})
        card_to_slot = {cid: i % num_skills for i, cid in enumerate(unique_cards)}
        seq = [(card_to_slot[cid], corr) for _, cid, corr in events]
        sequences.append(seq)

    return sequences


class DktSequenceDataset(Dataset):
    """PyTorch Dataset converting (skill_idx, is_correct) sequences into next-step DKT tensors."""

    def __init__(self, sequences: Sequence[SequenceSample], num_skills: int) -> None:
        self.sequences = [s for s in sequences if len(s) >= 2]
        self.num_skills = num_skills
        self.pad_token = 2 * num_skills

    def __len__(self) -> int:
        return len(self.sequences)

    def __getitem__(self, idx: int) -> Tuple[List[int], List[int], List[float]]:
        seq = self.sequences[idx]
        # Inputs at t = 0 .. T-2 predict target (q_{t+1}, a_{t+1})
        input_tokens = [q + (self.num_skills if a == 1 else 0) for q, a in seq[:-1]]
        target_skills = [q for q, _ in seq[1:]]
        target_labels = [float(a) for _, a in seq[1:]]
        return input_tokens, target_skills, target_labels


def _make_collate_fn(pad_token: int):
    def collate(batch):
        max_len = max(len(item[0]) for item in batch)
        batch_size = len(batch)

        inputs = torch.full((batch_size, max_len), pad_token, dtype=torch.long)
        target_skills = torch.zeros((batch_size, max_len), dtype=torch.long)
        target_labels = torch.zeros((batch_size, max_len), dtype=torch.float32)
        mask = torch.zeros((batch_size, max_len), dtype=torch.float32)
        lengths = torch.zeros(batch_size, dtype=torch.long)

        for i, (inp, t_skills, t_labels) in enumerate(batch):
            seq_len = len(inp)
            inputs[i, :seq_len] = torch.tensor(inp, dtype=torch.long)
            target_skills[i, :seq_len] = torch.tensor(t_skills, dtype=torch.long)
            target_labels[i, :seq_len] = torch.tensor(t_labels, dtype=torch.float32)
            mask[i, :seq_len] = 1.0
            lengths[i] = seq_len

        return inputs, target_skills, target_labels, mask, lengths

    return collate


def compute_roc_auc(y_true: np.ndarray, y_score: np.ndarray) -> float:
    """Exact ROC-AUC via Mann-Whitney U rank statistic (pure NumPy, no sklearn required)."""
    if len(y_true) == 0:
        return 0.5
    y_true = np.asarray(y_true, dtype=np.int64)
    y_score = np.asarray(y_score, dtype=np.float64)

    pos_count = int(np.sum(y_true == 1))
    neg_count = int(np.sum(y_true == 0))
    if pos_count == 0 or neg_count == 0:
        return 0.5

    order = np.argsort(y_score, kind="mergesort")
    sorted_scores = y_score[order]
    sorted_labels = y_true[order]

    # Average ranks for ties
    n = len(sorted_scores)
    ranks = np.empty(n, dtype=np.float64)
    i = 0
    while i < n:
        j = i
        while j + 1 < n and sorted_scores[j + 1] == sorted_scores[i]:
            j += 1
        avg_rank = 0.5 * (i + j) + 1.0
        ranks[i : j + 1] = avg_rank
        i = j + 1

    pos_rank_sum = float(np.sum(ranks[sorted_labels == 1]))
    auc = (pos_rank_sum - pos_count * (pos_count + 1) / 2.0) / (pos_count * neg_count)
    return float(auc)


def _evaluate(
    model: DktLstmModel,
    loader: DataLoader,
    criterion: nn.Module,
    device: torch.device,
) -> Tuple[float, float]:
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
    y_true = np.concatenate(all_labels) if all_labels else np.array([])
    y_score = np.concatenate(all_probs) if all_probs else np.array([])
    auc = compute_roc_auc(y_true, y_score)
    return avg_loss, auc


def train_dkt_model(
    sequences: Sequence[SequenceSample],
    config: Optional[DktModelConfig] = None,
    output_path: str | Path = "app/dkt/weights/dkt_lstm_v1.pt",
    epochs: int = 22,
    batch_size: int = 64,
    learning_rate: float = 2e-3,
    val_ratio: float = 0.2,
    seed: int = 42,
    verbose: bool = True,
) -> Dict[str, object]:
    """Trains DktLstmModel, tracks best validation ROC-AUC, and saves the checkpoint."""
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)

    cfg = config or DktModelConfig()
    valid_sequences = [s for s in sequences if len(s) >= 2]
    if len(valid_sequences) < 5:
        raise ValueError(f"Need at least 5 valid sequences to train DKT, got {len(valid_sequences)}")

    indices = list(range(len(valid_sequences)))
    random.shuffle(indices)
    split_idx = max(1, int(len(indices) * (1.0 - val_ratio)))
    if split_idx >= len(indices):
        split_idx = len(indices) - 1

    train_seqs = [valid_sequences[i] for i in indices[:split_idx]]
    val_seqs = [valid_sequences[i] for i in indices[split_idx:]]

    train_dataset = DktSequenceDataset(train_seqs, cfg.num_skills)
    val_dataset = DktSequenceDataset(val_seqs, cfg.num_skills)

    collate_fn = _make_collate_fn(cfg.padding_idx)
    train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True, collate_fn=collate_fn)
    val_loader = DataLoader(val_dataset, batch_size=batch_size, shuffle=False, collate_fn=collate_fn)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = DktLstmModel(cfg).to(device)
    criterion = nn.BCEWithLogitsLoss(reduction="none")
    optimizer = torch.optim.Adam(model.parameters(), lr=learning_rate, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
        optimizer, mode="max", factor=0.5, patience=2
    )

    best_auc = -1.0
    best_val_loss = float("inf")
    best_state_dict = None
    total_interactions = sum(len(s) for s in valid_sequences)

    for epoch in range(1, epochs + 1):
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
        val_loss, val_auc = _evaluate(model, val_loader, criterion, device)
        scheduler.step(val_auc)

        if val_auc > best_auc:
            best_auc = val_auc
            best_val_loss = val_loss
            best_state_dict = {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}

        if verbose and (epoch == 1 or epoch % 5 == 0 or epoch == epochs):
            print(
                f"[Epoch {epoch:02d}/{epochs}] "
                f"train_loss={train_loss:.4f} | val_loss={val_loss:.4f} | val_auc={val_auc:.4f}"
            )

    if best_state_dict is not None:
        model.load_state_dict(best_state_dict)

    metrics: Dict[str, object] = {
        "auc_score": round(best_auc, 4),
        "val_loss": round(best_val_loss, 4),
        "trained_samples_count": int(total_interactions),
        "num_sequences": len(valid_sequences),
        "epochs": epochs,
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }

    resolved_output = Path(output_path)
    if not resolved_output.is_absolute():
        resolved_output = Path(__file__).resolve().parents[2] / resolved_output
    saved_path = model.save_checkpoint(resolved_output, metrics=metrics)

    if verbose:
        print(
            f"Saved best DKT checkpoint to '{saved_path}' "
            f"(version={cfg.version_tag}, best_val_auc={metrics['auc_score']}, "
            f"val_loss={metrics['val_loss']}, samples={total_interactions})"
        )

    return {
        "weights_path": str(saved_path),
        "model_version": cfg.version_tag,
        **metrics,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Train SmartFlash PyTorch LSTM DKT model")
    parser.add_argument("--csv", type=str, default=None, help="Optional CSV exported from learning_logs")
    parser.add_argument("--num-sequences", type=int, default=4800, help="Synthetic sequences count")
    parser.add_argument("--num-skills", type=int, default=64, help="Number of canonical DKT skill slots")
    parser.add_argument("--embed-dim", type=int, default=64, help="Interaction embedding dimension")
    parser.add_argument("--hidden-dim", type=int, default=128, help="LSTM hidden dimension")
    parser.add_argument("--epochs", type=int, default=18, help="Training epochs")
    parser.add_argument("--batch-size", type=int, default=64, help="Mini-batch size")
    parser.add_argument("--lr", type=float, default=3e-3, help="Initial Adam learning rate")
    parser.add_argument("--version-tag", type=str, default="dkt-lstm-v1.0", help="Model version tag")
    parser.add_argument(
        "--output",
        type=str,
        default="app/dkt/weights/dkt_lstm_v1.pt",
        help="Output checkpoint path (relative to ai-ml-service/ or absolute)",
    )
    parser.add_argument("--seed", type=int, default=42, help="Random seed")
    args = parser.parse_args()

    config = DktModelConfig(
        num_skills=args.num_skills,
        embed_dim=args.embed_dim,
        hidden_dim=args.hidden_dim,
        version_tag=args.version_tag,
    )

    if args.csv:
        print(f"Loading real learning_logs sequences from '{args.csv}'...")
        sequences = load_sequences_from_csv(args.csv, num_skills=args.num_skills)
    else:
        print(f"Generating {args.num_sequences} synthetic IRT/memory sequences (num_skills={args.num_skills})...")
        sequences = generate_synthetic_dataset(
            num_sequences=args.num_sequences,
            num_skills=args.num_skills,
            seed=args.seed,
        )

    train_dkt_model(
        sequences=sequences,
        config=config,
        output_path=args.output,
        epochs=args.epochs,
        batch_size=args.batch_size,
        learning_rate=args.lr,
        seed=args.seed,
        verbose=True,
    )


if __name__ == "__main__":
    main()
