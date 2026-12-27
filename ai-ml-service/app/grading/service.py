import re
import threading
import unicodedata
from typing import List, Optional, Tuple

import numpy as np

MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"

_NEGATION_WORDS = {
    "not", "no", "never", "none", "nothing", "neither", "nowhere",
    "cannot", "cant", "dont", "doesnt", "didnt", "isnt", "arent",
    "khong", "chang", "cha", "chua", "dung", "khac",
}

_model = None
_model_lock = threading.Lock()


def _get_model():
    global _model
    if _model is None:
        with _model_lock:
            if _model is None:
                from sentence_transformers import SentenceTransformer
                _model = SentenceTransformer(MODEL_NAME)
    return _model


def _strip_diacritics(text: str) -> str:
    nfd = unicodedata.normalize("NFD", text)
    no_marks = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
    return no_marks.replace("đ", "d").replace("Đ", "D")


def _normalize_text(text: str, remove_diacritics: bool = False) -> str:
    value = (text or "").lower()
    if remove_diacritics:
        value = _strip_diacritics(value)
    value = re.sub(r"['’`]", "", value)
    value = re.sub(r"[^\w\s]", " ", value, flags=re.UNICODE)
    return re.sub(r"\s+", " ", value).strip()


def _build_candidates(expected_answer: str) -> List[str]:
    raw = (expected_answer or "").strip()
    if not raw:
        return []
    no_parens = re.sub(r"\([^)]*\)|\[[^\]]*\]", " ", raw)
    no_parens = re.sub(r"\s+", " ", no_parens).strip() or raw

    parts = [p.strip() for p in re.split(r"[\/;|]+", no_parens) if p.strip()]
    comma_parts = [p.strip() for p in no_parens.split(",") if p.strip()] if "," in no_parens else []
    if len(comma_parts) > 1 and all(len(p.split()) <= 4 for p in comma_parts):
        parts.extend(comma_parts)

    seen = set()
    ordered: List[str] = []
    for item in [raw, no_parens, *parts]:
        if item and item not in seen:
            seen.add(item)
            ordered.append(item)
    return ordered


def grade_semantic(
    user_answer: str,
    expected_answer: str,
    grading_mode: str = "moderate",
) -> Tuple[str, float, str]:
    raw_user = (user_answer or "").strip()
    raw_expected = (expected_answer or "").strip()
    if not raw_user or not raw_expected:
        return "WRONG", 0.0, "rule"

    # 1. Strict check
    if re.sub(r"\s+", " ", raw_user).lower() == re.sub(r"\s+", " ", raw_expected).lower():
        return "EXACT", 1.0, "rule"
    if grading_mode == "strict":
        return "WRONG", 0.0, "rule"

    # 2. Candidate exact match (handles "Thành lập, thiết lập" -> "thiết lập")
    candidates = _build_candidates(raw_expected)
    user_norm = _normalize_text(raw_user, remove_diacritics=False)
    user_norm_nodia = _normalize_text(raw_user, remove_diacritics=True)

    for cand in candidates:
        if user_norm and user_norm == _normalize_text(cand, remove_diacritics=False):
            return "EXACT", 1.0, "rule"
        if grading_mode == "relaxed" and user_norm_nodia and user_norm_nodia == _normalize_text(cand, remove_diacritics=True):
            return "EXACT", 1.0, "rule"

    # 3. Negation guard
    user_tokens = set(user_norm_nodia.split()) if user_norm_nodia else set()
    exp_tokens = set(_normalize_text(raw_expected, remove_diacritics=True).split())
    if any(tok in _NEGATION_WORDS and tok not in exp_tokens for tok in user_tokens):
        return "WRONG", 0.0, "rule-negation"

    # 4. Semantic Embedding Cosine Similarity (Pre-trained Multilingual MiniLM)
    model = _get_model()
    texts = [raw_user, *candidates]
    embeddings = model.encode(texts, normalize_embeddings=True)
    user_vec = embeddings[0]
    cand_vecs = embeddings[1:]

    sims = [float(np.dot(user_vec, c_vec)) for c_vec in cand_vecs]
    best_sim = max(0.0, min(1.0, max(sims) if sims else 0.0))

    threshold = 0.72 if grading_mode == "moderate" else 0.60
    verdict = "CLOSE_ENOUGH" if best_sim >= threshold else "WRONG"
    return verdict, round(best_sim, 4), MODEL_NAME
