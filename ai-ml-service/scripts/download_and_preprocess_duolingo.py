"""Download and preprocess real Duolingo Spaced Repetition dataset for SmartFlash DKT.

Source:
    Settles & Meeder (ACL 2016), "A Trainable Spaced Repetition Model for Language Learning"
    Hosted on HuggingFace: Zai04/Duolingo-Spaced-Repetition-Data (learning_traces.13m.csv)

Outputs (saved into `dkt_training_report/data/`):
    - 01_raw_duolingo_sample.csv
    - 02_preprocessed_dkt_learning_logs.csv   (format: user_id,set_id,card_id,is_correct,reviewed_at)
    - dataset_statistics.json
"""

from __future__ import annotations

import csv
import json
import sys
import time
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Tuple

import requests

DUOLINGO_URL = (
    "https://huggingface.co/datasets/Zai04/Duolingo-Spaced-Repetition-Data/"
    "resolve/main/learning_traces.13m.csv"
)

PROJECT_ROOT = Path(__file__).resolve().parents[2]
REPORT_DIR = PROJECT_ROOT / "dkt_training_report"
DATA_DIR = REPORT_DIR / "data"

RAW_CSV_PATH = DATA_DIR / "01_raw_duolingo_sample.csv"
PREPROCESSED_CSV_PATH = DATA_DIR / "02_preprocessed_dkt_learning_logs.csv"
STATS_JSON_PATH = DATA_DIR / "dataset_statistics.json"

MAX_RAW_ROWS = 300_000
MAX_SKILLS_PER_SET = 64
MIN_SEQ_LEN = 8
MAX_SEQ_LEN = 100


def download_raw_sample(max_rows: int = MAX_RAW_ROWS) -> Dict[str, object]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if RAW_CSV_PATH.exists() and RAW_CSV_PATH.stat().st_size > 1_000_000:
        print(f"[INFO] Raw sample already exists at {RAW_CSV_PATH} ({RAW_CSV_PATH.stat().st_size / 1e6:.2f} MB)")
        with open(RAW_CSV_PATH, "r", encoding="utf-8", newline="") as f:
            row_count = sum(1 for _ in f) - 1
        return {
            "source_url": DUOLINGO_URL,
            "raw_file": str(RAW_CSV_PATH),
            "raw_rows_downloaded": row_count,
            "raw_file_size_mb": round(RAW_CSV_PATH.stat().st_size / 1e6, 2),
            "reused_existing": True,
        }

    print(f"[STEP 1] Streaming first {max_rows:,} real rows from Duolingo dataset...")
    t0 = time.perf_counter()
    row_count = 0

    with requests.get(DUOLINGO_URL, stream=True, timeout=60) as resp:
        resp.raise_for_status()
        with open(RAW_CSV_PATH, "w", encoding="utf-8", newline="") as out_f:
            for idx, line_bytes in enumerate(resp.iter_lines()):
                if not line_bytes:
                    continue
                line = line_bytes.decode("utf-8", errors="replace")
                out_f.write(line + "\n")
                if idx > 0:
                    row_count += 1
                    if row_count % 100_000 == 0:
                        print(f"  ...downloaded {row_count:,} rows ({time.perf_counter() - t0:.1f}s)")
                    if row_count >= max_rows:
                        break

    elapsed = round(time.perf_counter() - t0, 2)
    size_mb = round(RAW_CSV_PATH.stat().st_size / 1e6, 2)
    print(f"[DONE] Saved {row_count:,} raw rows to {RAW_CSV_PATH} ({size_mb} MB in {elapsed}s)")
    return {
        "source_url": DUOLINGO_URL,
        "raw_file": str(RAW_CSV_PATH),
        "raw_rows_downloaded": row_count,
        "raw_file_size_mb": size_mb,
        "download_time_sec": elapsed,
        "reused_existing": False,
    }


def preprocess_duolingo_to_dkt_csv() -> Dict[str, object]:
    print(f"[STEP 2] Preprocessing {RAW_CSV_PATH} -> {PREPROCESSED_CSV_PATH}...")
    t0 = time.perf_counter()

    raw_rows_total = 0
    dropped_invalid = 0
    raw_users = set()
    raw_lexemes = set()
    raw_lang_counts: Counter = Counter()
    raw_label_counts: Counter = Counter()

    # Group by (user_id_str, learning_language)
    grouped: Dict[Tuple[str, str], List[Tuple[int, str, int, float]]] = defaultdict(list)

    with open(RAW_CSV_PATH, "r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            raw_rows_total += 1
            try:
                user_str = (row.get("user_id") or "").strip()
                lexeme_str = (row.get("lexeme_id") or "").strip()
                lang = (row.get("learning_language") or "unknown").strip()
                ts = int(row["timestamp"])
                p_recall = float(row["p_recall"])
                session_seen = int(row["session_seen"])
            except (KeyError, ValueError, TypeError):
                dropped_invalid += 1
                continue

            if not user_str or not lexeme_str or session_seen <= 0 or not (0.0 <= p_recall <= 1.0):
                dropped_invalid += 1
                continue

            # Standard binary recall label: 1 if all occurrences in session recalled, else 0
            is_correct = 1 if p_recall >= 1.0 else 0

            raw_users.add(user_str)
            raw_lexemes.add(lexeme_str)
            raw_lang_counts[lang] += 1
            raw_label_counts[is_correct] += 1

            grouped[(user_str, lang)].append((ts, lexeme_str, is_correct, p_recall))

    # Build deterministic integer IDs & chunk into sets of <= 64 unique cards and <= MAX_SEQ_LEN
    user_id_map: Dict[str, int] = {}
    card_id_map: Dict[str, int] = {}

    def get_user_id(u: str) -> int:
        if u not in user_id_map:
            user_id_map[u] = len(user_id_map) + 1
        return user_id_map[u]

    def get_card_id(lex: str) -> int:
        if lex not in card_id_map:
            card_id_map[lex] = len(card_id_map) + 1
        return card_id_map[lex]

    next_set_id = 1
    preprocessed_rows: List[Tuple[int, int, int, int, str]] = []
    seq_lengths: List[int] = []
    unique_cards_per_seq: List[int] = []
    final_label_counts: Counter = Counter()
    final_lang_counts: Counter = Counter()
    final_users = set()
    final_cards = set()
    dropped_short_groups = 0
    dropped_single_card_seqs = 0

    for (user_str, lang), events in sorted(grouped.items()):
        events.sort(key=lambda e: (e[0], e[1]))
        if len(events) < MIN_SEQ_LEN:
            dropped_short_groups += 1
            continue

        # Split learner stream into set chunks so each set has <= MAX_SKILLS_PER_SET unique cards
        # and <= MAX_SEQ_LEN interactions (eliminates slot collisions in 64-skill DKT)
        chunk: List[Tuple[int, str, int, float]] = []
        chunk_cards = set()

        def flush_chunk(ch: List[Tuple[int, str, int, float]], ch_cards: set) -> None:
            nonlocal next_set_id, dropped_single_card_seqs
            if len(ch) < MIN_SEQ_LEN:
                return
            if len(ch_cards) < 2:
                dropped_single_card_seqs += 1
                return
            uid = get_user_id(user_str)
            sid = next_set_id
            next_set_id += 1
            seq_lengths.append(len(ch))
            unique_cards_per_seq.append(len(ch_cards))
            final_users.add(uid)
            final_lang_counts[lang] += len(ch)

            for ts, lex, corr, _ in ch:
                cid = get_card_id(lex)
                final_cards.add(cid)
                final_label_counts[corr] += 1
                iso_ts = datetime.fromtimestamp(ts, tz=timezone.utc).isoformat()
                preprocessed_rows.append((uid, sid, cid, corr, iso_ts))

        for ev in events:
            lex = ev[1]
            would_exceed_cards = (lex not in chunk_cards) and (len(chunk_cards) >= MAX_SKILLS_PER_SET)
            would_exceed_len = len(chunk) >= MAX_SEQ_LEN
            if would_exceed_cards or would_exceed_len:
                flush_chunk(chunk, chunk_cards)
                chunk = []
                chunk_cards = set()
            chunk.append(ev)
            chunk_cards.add(lex)

        flush_chunk(chunk, chunk_cards)

    with open(PREPROCESSED_CSV_PATH, "w", encoding="utf-8", newline="") as out_f:
        writer = csv.writer(out_f)
        writer.writerow(["user_id", "set_id", "card_id", "is_correct", "reviewed_at"])
        writer.writerows(preprocessed_rows)

    elapsed = round(time.perf_counter() - t0, 2)
    pre_size_mb = round(PREPROCESSED_CSV_PATH.stat().st_size / 1e6, 2)

    stats = {
        "dataset_name": "Duolingo Spaced Repetition Dataset (Settles & Meeder, ACL 2016)",
        "preprocessing_config": {
            "max_raw_rows": MAX_RAW_ROWS,
            "min_seq_len": MIN_SEQ_LEN,
            "max_seq_len": MAX_SEQ_LEN,
            "max_skills_per_set": MAX_SKILLS_PER_SET,
            "label_rule": "is_correct = 1 if p_recall == 1.0 (full session recall) else 0",
        },
        "raw": {
            "total_rows": raw_rows_total,
            "dropped_invalid_rows": dropped_invalid,
            "unique_users": len(raw_users),
            "unique_lexemes": len(raw_lexemes),
            "label_correct_1": raw_label_counts[1],
            "label_incorrect_0": raw_label_counts[0],
            "positive_rate": round(raw_label_counts[1] / max(raw_label_counts[1] + raw_label_counts[0], 1), 4),
            "top_languages": dict(raw_lang_counts.most_common(10)),
        },
        "preprocessed": {
            "file": str(PREPROCESSED_CSV_PATH),
            "file_size_mb": pre_size_mb,
            "total_interactions": len(preprocessed_rows),
            "retention_rate": round(len(preprocessed_rows) / max(raw_rows_total, 1), 4),
            "num_sequences": len(seq_lengths),
            "unique_users": len(final_users),
            "unique_cards": len(final_cards),
            "label_correct_1": final_label_counts[1],
            "label_incorrect_0": final_label_counts[0],
            "positive_rate": round(
                final_label_counts[1] / max(final_label_counts[1] + final_label_counts[0], 1), 4
            ),
            "seq_len_min": min(seq_lengths) if seq_lengths else 0,
            "seq_len_max": max(seq_lengths) if seq_lengths else 0,
            "seq_len_mean": round(sum(seq_lengths) / max(len(seq_lengths), 1), 2),
            "seq_len_median": sorted(seq_lengths)[len(seq_lengths) // 2] if seq_lengths else 0,
            "unique_cards_per_seq_mean": round(
                sum(unique_cards_per_seq) / max(len(unique_cards_per_seq), 1), 2
            ),
            "dropped_short_groups": dropped_short_groups,
            "dropped_single_card_seqs": dropped_single_card_seqs,
            "top_languages": dict(final_lang_counts.most_common(10)),
            "preprocessing_time_sec": elapsed,
        },
    }

    print(
        f"[DONE] Preprocessed {len(preprocessed_rows):,} interactions into {len(seq_lengths):,} sequences "
        f"({len(final_users):,} users, {len(final_cards):,} cards, pos_rate={stats['preprocessed']['positive_rate']:.2%}) "
        f"in {elapsed}s"
    )
    return stats


def main() -> None:
    dl_info = download_raw_sample(MAX_RAW_ROWS)
    stats = preprocess_duolingo_to_dkt_csv()
    stats["download"] = dl_info
    with open(STATS_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(stats, f, indent=2, ensure_ascii=False)
    print(f"[SAVED] Dataset statistics -> {STATS_JSON_PATH}")


if __name__ == "__main__":
    main()
