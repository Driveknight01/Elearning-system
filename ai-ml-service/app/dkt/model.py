"""PyTorch LSTM architecture for Deep Knowledge Tracing (DKT).

Follows the canonical DKT formulation (Piech et al., NeurIPS 2015):
- Each interaction (q_t, a_t) with skill slot q_t in [0, num_skills - 1] and
  correctness a_t in {0, 1} is encoded as token x_t = q_t + a_t * num_skills.
- An Embedding + LSTM processes the sequence to update the learner's latent
  knowledge state h_t.
- A linear readout head maps h_t -> logits of shape (num_skills,), and sigmoid
  produces mastery probability y_hat in [0, 1] for every skill slot.
"""

from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

import torch
import torch.nn as nn


@dataclass
class DktModelConfig:
    num_skills: int = 64
    embed_dim: int = 64
    hidden_dim: int = 128
    num_layers: int = 1
    dropout: float = 0.2
    version_tag: str = "dkt-lstm-v1.0"

    @property
    def num_interaction_tokens(self) -> int:
        # 2 * num_skills valid tokens + 1 padding token at index 2 * num_skills
        return 2 * self.num_skills + 1

    @property
    def padding_idx(self) -> int:
        return 2 * self.num_skills

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "DktModelConfig":
        return cls(
            num_skills=int(data.get("num_skills", 64)),
            embed_dim=int(data.get("embed_dim", 64)),
            hidden_dim=int(data.get("hidden_dim", 128)),
            num_layers=int(data.get("num_layers", 1)),
            dropout=float(data.get("dropout", 0.2)),
            version_tag=str(data.get("version_tag", "dkt-lstm-v1.0")),
        )


class DktLstmModel(nn.Module):
    """Deep Knowledge Tracing neural network backed by PyTorch LSTM."""

    def __init__(self, config: Optional[DktModelConfig] = None) -> None:
        super().__init__()
        self.config = config or DktModelConfig()

        self.interaction_embedding = nn.Embedding(
            num_embeddings=self.config.num_interaction_tokens,
            embedding_dim=self.config.embed_dim,
            padding_idx=self.config.padding_idx,
        )
        self.lstm = nn.LSTM(
            input_size=self.config.embed_dim,
            hidden_size=self.config.hidden_dim,
            num_layers=self.config.num_layers,
            batch_first=True,
            dropout=self.config.dropout if self.config.num_layers > 1 else 0.0,
        )
        self.dropout = nn.Dropout(self.config.dropout)
        self.output_head = nn.Linear(self.config.hidden_dim, self.config.num_skills)

        self._init_weights()

    def _init_weights(self) -> None:
        nn.init.normal_(self.interaction_embedding.weight, mean=0.0, std=0.05)
        with torch.no_grad():
            self.interaction_embedding.weight[self.config.padding_idx].zero_()
        nn.init.xavier_uniform_(self.output_head.weight)
        nn.init.zeros_(self.output_head.bias)

    def encode_interaction(self, skill_idx: int, is_correct: bool) -> int:
        """Encodes (q_t, a_t) into token ID in [0, 2 * num_skills - 1]."""
        if not (0 <= skill_idx < self.config.num_skills):
            raise ValueError(
                f"skill_idx must be in [0, {self.config.num_skills - 1}], got {skill_idx}"
            )
        return skill_idx + (self.config.num_skills if is_correct else 0)

    def forward(
        self,
        interaction_ids: torch.Tensor,
        lengths: Optional[torch.Tensor] = None,
    ) -> torch.Tensor:
        """
        Args:
            interaction_ids: LongTensor of shape (batch_size, seq_len).
            lengths: Optional 1D LongTensor of actual sequence lengths for packed LSTM.

        Returns:
            logits: FloatTensor of shape (batch_size, seq_len, num_skills).
        """
        embedded = self.interaction_embedding(interaction_ids)

        if lengths is not None:
            packed = nn.utils.rnn.pack_padded_sequence(
                embedded,
                lengths.cpu(),
                batch_first=True,
                enforce_sorted=False,
            )
            packed_out, _ = self.lstm(packed)
            lstm_out, _ = nn.utils.rnn.pad_packed_sequence(
                packed_out,
                batch_first=True,
                total_length=interaction_ids.size(1),
            )
        else:
            lstm_out, _ = self.lstm(embedded)

        logits = self.output_head(self.dropout(lstm_out))
        return logits

    @torch.no_grad()
    def predict_next_probs(self, interaction_ids: torch.Tensor) -> torch.Tensor:
        """Predicts mastery probabilities y_hat in [0, 1] after the final step.

        Args:
            interaction_ids: LongTensor of shape (batch_size, seq_len), seq_len >= 1.

        Returns:
            FloatTensor of shape (batch_size, num_skills) with values in (0, 1).
        """
        was_training = self.training
        self.eval()
        try:
            logits = self.forward(interaction_ids)
            last_logits = logits[:, -1, :]
            return torch.sigmoid(last_logits)
        finally:
            if was_training:
                self.train()

    def save_checkpoint(
        self,
        checkpoint_path: str | Path,
        metrics: Optional[Dict[str, Any]] = None,
    ) -> Path:
        path = Path(checkpoint_path)
        path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "config": self.config.to_dict(),
            "state_dict": self.state_dict(),
            "metrics": metrics or {},
        }
        torch.save(payload, path)
        return path

    @classmethod
    def load_checkpoint(
        cls,
        checkpoint_path: str | Path,
        device: str = "cpu",
    ) -> Tuple["DktLstmModel", Dict[str, Any]]:
        path = Path(checkpoint_path)
        payload = torch.load(path, map_location=device, weights_only=False)
        config = DktModelConfig.from_dict(payload["config"])
        model = cls(config=config)
        model.load_state_dict(payload["state_dict"])
        model.to(device)
        model.eval()
        metrics = payload.get("metrics", {})
        return model, metrics
