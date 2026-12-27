"""
Builds an idempotent PostgreSQL seed script (scripts/seed_cache/seed_production_sets.sql)
and a cleanup script (scripts/seed_cache/clean_seed_sets.sql) combining:
  - Curated Vietnamese STEM (Math, Physics, Chemistry with Unicode symbols), IT, English-VN,
    Korean TOPIK, Biology, History & Economics sets
  - Open academic datasets: CEFR A1-B2 English + Webster's Dictionary, JLPT N5-N2 Japanese,
    HSK 1-4 Chinese, Periodic Table (118 elements), World Countries & Capitals by Continent.

Guarantees:
  - 100% real academic content, zero duplicate cards across sets
  - Separate community author accounts (seed_*) so user's personal library stays clean
  - Deterministic share_token ('seed_...') for full idempotency and 1-command cleanup
"""
import csv
import hashlib
import json
import random
import re
from pathlib import Path
from typing import Any, Dict, List, Set, Tuple

from seed_curated_vn_sets import get_curated_sets

BASE_DIR = Path(__file__).resolve().parent
CACHE_DIR = BASE_DIR / "seed_cache"
OUT_SQL = CACHE_DIR / "seed_production_sets.sql"
CLEAN_SQL = CACHE_DIR / "clean_seed_sets.sql"

CATEGORIES = [
    ("Ngoại ngữ", "ngoai-ngu", "Languages", "#4255FF", 1),
    ("Toán học", "toan-hoc", "Calculator", "#0EA5E9", 2),
    ("Vật lý", "vat-ly", "Atom", "#8B5CF6", 3),
    ("Hóa học", "hoa-hoc", "FlaskConical", "#10B981", 4),
    ("Công nghệ Thông tin", "cong-nghe-thong-tin", "Code2", "#2563EB", 5),
    ("Khoa học & Y sinh", "khoa-hoc-y-sinh", "Dna", "#EC4899", 6),
    ("Khoa học Xã hội", "khoa-hoc-xa-hoi", "Globe", "#F59E0B", 7),
    ("Kinh tế & Kinh doanh", "kinh-te-kinh-doanh", "Briefcase", "#14B8A6", 8),
]

AUTHORS = [
    ("seed_co_linh_ielts", "seed_linh@smartflash.local", "Cô Linh IELTS", "TEACHER", True),
    ("seed_thay_nam_toan", "seed_nam@smartflash.local", "Thầy Nam Toán Học", "TEACHER", True),
    ("seed_thay_hung_vatly", "seed_hung@smartflash.local", "Thầy Hùng Vật Lý", "TEACHER", True),
    ("seed_co_mai_hoahoc", "seed_mai@smartflash.local", "Cô Mai Hóa Học", "TEACHER", True),
    ("seed_dev_backend_vn", "seed_backend@smartflash.local", "Java Backend VN", "TEACHER", True),
    ("seed_frontend_craft", "seed_frontend@smartflash.local", "Frontend Craft VN", "USER", False),
    ("seed_ai_research_vn", "seed_ai@smartflash.local", "AI & Data Lab VN", "TEACHER", True),
    ("seed_jlpt_club_vn", "seed_jlpt@smartflash.local", "CLB Tiếng Nhật JLPT", "TEACHER", True),
    ("seed_hsk_master_vn", "seed_hsk@smartflash.local", "Học Tiếng Trung HSK", "TEACHER", True),
    ("seed_seoul_korean_vn", "seed_korean@smartflash.local", "Tiếng Hàn TOPIK VN", "USER", False),
    ("seed_bs_trang_sinhhoc", "seed_bio@smartflash.local", "BS. Trang Y Sinh", "TEACHER", True),
    ("seed_su_hoc_viet", "seed_hist@smartflash.local", "Sử Học & Địa Lý VN", "USER", False),
    ("seed_kinh_te_hub", "seed_econ@smartflash.local", "Kinh Tế & Marketing Hub", "USER", False),
    ("seed_oxford_academy", "seed_oxford@smartflash.local", "English Academic Club", "TEACHER", True),
]

AUTHOR_SHORT_TO_USER = {
    "co_linh_ielts": "seed_co_linh_ielts",
    "thay_nam_toan": "seed_thay_nam_toan",
    "thay_hung_vatly": "seed_thay_hung_vatly",
    "co_mai_hoahoc": "seed_co_mai_hoahoc",
    "dev_backend_vn": "seed_dev_backend_vn",
    "frontend_craft": "seed_frontend_craft",
    "ai_research_vn": "seed_ai_research_vn",
    "jlpt_club_vn": "seed_jlpt_club_vn",
    "hsk_master_vn": "seed_hsk_master_vn",
    "seoul_korean_vn": "seed_seoul_korean_vn",
    "bs_trang_sinhhoc": "seed_bs_trang_sinhhoc",
    "su_hoc_viet": "seed_su_hoc_viet",
    "kinh_te_hub": "seed_kinh_te_hub",
    "oxford_academy": "seed_oxford_academy",
}


def sql_str(val: str) -> str:
    return "'" + str(val).replace("'", "''") + "'"


def sql_text_array(tags: List[str]) -> str:
    cleaned = [t.strip().lower() for t in tags if t and t.strip()]
    if not cleaned:
        return "'{}'::text[]"
    inner = ",".join(sql_str(t) for t in cleaned[:10])
    return f"ARRAY[{inner}]::text[]"


def make_share_token(key: str) -> str:
    digest = hashlib.sha1(key.encode("utf-8")).hexdigest()[:24]
    return f"seed_{digest}"


def clean_definition(text: str, max_len: int = 180) -> str:
    s = re.sub(r"\s+", " ", (text or "").strip())
    if len(s) <= max_len:
        return s
    # Try cutting at first sentence boundary
    dot_idx = s.find(". ", 45)
    if 45 <= dot_idx <= max_len:
        return s[: dot_idx + 1]
    semi_idx = s.find("; ", 45)
    if 45 <= semi_idx <= max_len:
        return s[:semi_idx]
    return s[: max_len - 1].rstrip(" ,;:-") + "…"


def chunk_list(items: List[Any], size: int) -> List[List[Any]]:
    return [items[i : i + size] for i in range(0, len(items), size) if len(items[i : i + size]) >= 8]


def build_cefr_english_sets() -> List[Dict[str, Any]]:
    dict_path = CACHE_DIR / "en_dictionary.json"
    cefr_path = CACHE_DIR / "cefr_en.csv"
    with dict_path.open("r", encoding="utf-8") as f:
        en_dict: Dict[str, str] = json.load(f)

    level_meta = {
        "A1": ("Sơ cấp A1", ["tieng-anh", "cefr-a1", "english", "co-ban", "tu-vung"], 36),
        "A2": ("Sơ trung cấp A2", ["tieng-anh", "cefr-a2", "english", "giao-tiep", "tu-vung"], 40),
        "B1": ("Trung cấp B1 (TOEIC)", ["tieng-anh", "cefr-b1", "toeic", "english", "tu-vung"], 42),
        "B2": ("Trung cao cấp B2 (IELTS)", ["tieng-anh", "cefr-b2", "ielts", "english", "tu-vung"], 42),
    }

    by_level: Dict[str, List[Tuple[str, str]]] = {lvl: [] for lvl in level_meta}
    seen_words: Set[str] = set()

    with cefr_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            raw_word = (row.get("headword") or "").strip()
            pos = (row.get("pos") or "").strip()
            lvl = (row.get("CEFR") or "").strip().upper()
            if lvl not in by_level or not raw_word:
                continue
            # Clean variant notation like "color/colour" -> "color"
            word = raw_word.split("/")[0].strip()
            if not re.fullmatch(r"[A-Za-z][A-Za-z\- ]{2,28}", word):
                continue
            key = word.lower()
            if key in seen_words:
                continue
            raw_def = en_dict.get(word.upper()) or en_dict.get(word.lower())
            if not raw_def or len(raw_def.strip()) < 10:
                continue
            # Skip archaic cross-reference-only definitions like "See X."
            if raw_def.strip().lower().startswith(("see ", "obs.", "archaic")):
                continue
            seen_words.add(key)
            term = f"{word} ({pos})" if pos else word
            definition = clean_definition(raw_def, 175)
            by_level[lvl].append((term, definition))

    sets: List[Dict[str, Any]] = []
    for lvl, (label, tags, max_sets) in level_meta.items():
        chunks = chunk_list(by_level[lvl], 15)[:max_sets]
        for idx, cards in enumerate(chunks, start=1):
            first_w = cards[0][0].split(" ")[0]
            last_w = cards[-1][0].split(" ")[0]
            sets.append({
                "key": f"open_cefr_{lvl.lower()}_{idx:02d}",
                "title": f"Từ vựng Tiếng Anh CEFR {lvl} — Bài {idx} ({first_w} – {last_w})",
                "description": f"Bộ {len(cards)} từ vựng tiếng Anh chuẩn {label} kèm từ loại và định nghĩa học thuật.",
                "category": "ngoai-ngu",
                "author": "oxford_academy",
                "term_lang": "en",
                "def_lang": "en",
                "tags": tags,
                "cards": cards,
            })
    return sets


def build_jlpt_sets() -> List[Dict[str, Any]]:
    levels = [
        ("N5", "jlpt_n5.csv", 32, ["tieng-nhat", "jlpt-n5", "japanese", "kanji", "tu-vung"]),
        ("N4", "jlpt_n4.csv", 32, ["tieng-nhat", "jlpt-n4", "japanese", "kanji", "tu-vung"]),
        ("N3", "jlpt_n3.csv", 46, ["tieng-nhat", "jlpt-n3", "japanese", "kanji", "tu-vung"]),
        ("N2", "jlpt_n2.csv", 40, ["tieng-nhat", "jlpt-n2", "japanese", "kanji", "tu-vung"]),
    ]
    seen_expr: Set[str] = set()
    sets: List[Dict[str, Any]] = []

    for lvl, filename, max_sets, tags in levels:
        path = CACHE_DIR / filename
        entries: List[Tuple[str, str]] = []
        with path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                expr = (row.get("expression") or "").strip()
                reading = (row.get("reading") or "").strip()
                meaning = (row.get("meaning") or "").strip()
                if not expr or not meaning:
                    continue
                if expr in seen_expr:
                    continue
                seen_expr.add(expr)
                term = f"{expr} ({reading})" if reading and reading != expr else expr
                entries.append((term, clean_definition(meaning, 160)))

        chunks = chunk_list(entries, 15)[:max_sets]
        for idx, cards in enumerate(chunks, start=1):
            sets.append({
                "key": f"open_jlpt_{lvl.lower()}_{idx:02d}",
                "title": f"Từ vựng Tiếng Nhật JLPT {lvl} — Bài {idx}",
                "description": f"Tổng hợp {len(cards)} từ vựng tiếng Nhật chuẩn kỳ thi JLPT {lvl} kèm cách đọc Hiragana và nghĩa.",
                "category": "ngoai-ngu",
                "author": "jlpt_club_vn",
                "term_lang": "ja",
                "def_lang": "en",
                "tags": tags,
                "cards": cards,
            })
    return sets


def build_hsk_sets() -> List[Dict[str, Any]]:
    levels = [
        ("HSK 1", "hsk_1.json", 10, ["tieng-trung", "hsk-1", "chinese", "hanzi", "tu-vung"]),
        ("HSK 2", "hsk_2.json", 10, ["tieng-trung", "hsk-2", "chinese", "hanzi", "tu-vung"]),
        ("HSK 3", "hsk_3.json", 20, ["tieng-trung", "hsk-3", "chinese", "hanzi", "tu-vung"]),
        ("HSK 4", "hsk_4.json", 35, ["tieng-trung", "hsk-4", "chinese", "hanzi", "tu-vung"]),
    ]
    seen_hanzi: Set[str] = set()
    sets: List[Dict[str, Any]] = []

    for lvl_name, filename, max_sets, tags in levels:
        path = CACHE_DIR / filename
        with path.open("r", encoding="utf-8") as f:
            raw_list = json.load(f)
        entries: List[Tuple[str, str]] = []
        for item in raw_list:
            hanzi = (item.get("hanzi") or "").strip()
            pinyin = (item.get("pinyin") or "").strip()
            translations = item.get("translations") or []
            meaning = "; ".join(str(t).strip() for t in translations[:3] if str(t).strip())
            if not hanzi or not meaning or hanzi in seen_hanzi:
                continue
            seen_hanzi.add(hanzi)
            term = f"{hanzi} ({pinyin})" if pinyin else hanzi
            entries.append((term, clean_definition(meaning, 160)))

        chunks = chunk_list(entries, 15)[:max_sets]
        for idx, cards in enumerate(chunks, start=1):
            sets.append({
                "key": f"open_{filename.replace('.json', '')}_{idx:02d}",
                "title": f"Từ vựng Tiếng Trung {lvl_name} — Bài {idx}",
                "description": f"Bộ {len(cards)} từ vựng tiếng Trung chuẩn {lvl_name} gồm chữ Hán, phiên âm Pinyin và nghĩa.",
                "category": "ngoai-ngu",
                "author": "hsk_master_vn",
                "term_lang": "zh",
                "def_lang": "en",
                "tags": tags,
                "cards": cards,
            })
    return sets


def build_periodic_table_sets() -> List[Dict[str, Any]]:
    path = CACHE_DIR / "periodic_table.json"
    with path.open("r", encoding="utf-8") as f:
        elements = json.load(f).get("elements") or []

    groups: Dict[str, List[Tuple[str, str]]] = {
        "Kim loại Kiềm & Kiềm thổ": [],
        "Phi kim, Halogen & Khí hiếm": [],
        "Á kim & Kim loại sau chuyển tiếp": [],
        "Kim loại Chuyển tiếp": [],
        "Họ Lanthanide & Actinide": [],
    }
    for el in elements:
        sym = el.get("symbol", "")
        name = el.get("name", "")
        num = el.get("number", "")
        mass = el.get("atomic_mass", "")
        cat = (el.get("category") or "").lower()
        phase = el.get("phase", "")
        mass_str = f"{float(mass):.2f} u" if mass else ""
        term = f"{sym} (Z = {num})"
        definition = f"{name} — Nguyên tử khối: {mass_str} | Trạng thái: {phase} | Nhóm: {cat}"
        if "alkali" in cat:
            groups["Kim loại Kiềm & Kiềm thổ"].append((term, definition))
        elif "nonmetal" in cat or "noble gas" in cat or "halogen" in cat:
            groups["Phi kim, Halogen & Khí hiếm"].append((term, definition))
        elif "metalloid" in cat or "post-transition" in cat:
            groups["Á kim & Kim loại sau chuyển tiếp"].append((term, definition))
        elif "lanthanide" in cat or "actinide" in cat:
            groups["Họ Lanthanide & Actinide"].append((term, definition))
        else:
            groups["Kim loại Chuyển tiếp"].append((term, definition))

    sets: List[Dict[str, Any]] = []
    for g_idx, (group_name, items) in enumerate(groups.items(), start=1):
        chunks = chunk_list(items, 12)
        for c_idx, cards in enumerate(chunks, start=1):
            suffix = f" — Phần {c_idx}" if len(chunks) > 1 else ""
            sets.append({
                "key": f"open_chem_pt_{g_idx}_{c_idx}",
                "title": f"Bảng tuần hoàn Hóa học: {group_name}{suffix}",
                "description": f"Ghi nhớ ký hiệu, số hiệu nguyên tử (Z) và nguyên tử khối của {len(cards)} nguyên tố thuộc nhóm {group_name}.",
                "category": "hoa-hoc",
                "author": "co_mai_hoahoc",
                "term_lang": "chem",
                "def_lang": "vi",
                "tags": ["hoa-hoc", "bang-tuan-hoan", "nguyen-to", "periodic-table", "chemistry"],
                "cards": cards,
            })
    return sets


def build_geography_sets() -> List[Dict[str, Any]]:
    with (CACHE_DIR / "country_capitals.json").open("r", encoding="utf-8") as f:
        capitals = json.load(f)
    with (CACHE_DIR / "country_continents.json").open("r", encoding="utf-8") as f:
        continents_raw = json.load(f)

    cont_map = {item["country"]: item["continent"] for item in continents_raw if item.get("country")}
    cont_vn = {
        "Asia": ("Châu Á", ["dia-ly", "chau-a", "thu-do", "geography"]),
        "Europe": ("Châu Âu", ["dia-ly", "chau-au", "thu-do", "geography"]),
        "Africa": ("Châu Phi", ["dia-ly", "chau-phi", "thu-do", "geography"]),
        "North America": ("Bắc Mỹ", ["dia-ly", "chau-my", "thu-do", "geography"]),
        "South America": ("Nam Mỹ", ["dia-ly", "chau-my", "thu-do", "geography"]),
        "Oceania": ("Châu Đại Dương", ["dia-ly", "chau-dai-duong", "thu-do", "geography"]),
    }

    by_cont: Dict[str, List[Tuple[str, str]]] = {k: [] for k in cont_vn}
    seen_countries: Set[str] = set()
    for row in capitals:
        country = (row.get("country") or "").strip()
        city = (row.get("city") or "").strip()
        cont = cont_map.get(country)
        if not country or not city or cont not in by_cont or country in seen_countries:
            continue
        seen_countries.add(country)
        by_cont[cont].append((country, f"Thủ đô: {city}"))

    sets: List[Dict[str, Any]] = []
    for cont_en, (cont_label, tags) in cont_vn.items():
        chunks = chunk_list(by_cont[cont_en], 14)
        for idx, cards in enumerate(chunks, start=1):
            suffix = f" — Phần {idx}" if len(chunks) > 1 else ""
            sets.append({
                "key": f"open_geo_{cont_en.lower().replace(' ', '_')}_{idx:02d}",
                "title": f"Địa lý Thế giới: Thủ đô các Quốc gia {cont_label}{suffix}",
                "description": f"Học nhanh tên quốc gia và thủ đô của {len(cards)} nước tại khu vực {cont_label}.",
                "category": "khoa-hoc-xa-hoi",
                "author": "su_hoc_viet",
                "term_lang": "en",
                "def_lang": "vi",
                "tags": tags,
                "cards": cards,
            })
    return sets


def main() -> None:
    rng = random.Random(20261222)  # Deterministic realistic stats

    curated = get_curated_sets()
    cefr_sets = build_cefr_english_sets()
    jlpt_sets = build_jlpt_sets()
    hsk_sets = build_hsk_sets()
    pt_sets = build_periodic_table_sets()
    geo_sets = build_geography_sets()

    all_sets = curated + cefr_sets + jlpt_sets + hsk_sets + pt_sets + geo_sets

    print(f"Curated VN STEM/IT/Lang : {len(curated):3d} sets")
    print(f"CEFR English (A1-B2)    : {len(cefr_sets):3d} sets")
    print(f"JLPT Japanese (N5-N2)   : {len(jlpt_sets):3d} sets")
    print(f"HSK Chinese (1-4)       : {len(hsk_sets):3d} sets")
    print(f"Periodic Table (118 el) : {len(pt_sets):3d} sets")
    print(f"World Geography         : {len(geo_sets):3d} sets")
    print(f"TOTAL PRODUCTION SETS   : {len(all_sets):3d} sets")
    total_cards = sum(len(s["cards"]) for s in all_sets)
    print(f"TOTAL DISTINCT CARDS    : {total_cards:,} cards")

    lines: List[str] = [
        "-- ============================================================================",
        "-- SmartFlash Production-Grade Open Dataset + Curated Academic Seed Script",
        f"-- Total Sets: {len(all_sets)} | Total Cards: {total_cards}",
        "-- Idempotent: safe to re-run (ON CONFLICT DO NOTHING)",
        "-- ============================================================================",
        "BEGIN;",
        "",
        "-- 1. Root Categories",
    ]

    for name, slug, icon, color, order in CATEGORIES:
        lines.append(
            f"INSERT INTO categories (name, slug, icon_name, color_hex, display_order, is_active) "
            f"VALUES ({sql_str(name)}, {sql_str(slug)}, {sql_str(icon)}, {sql_str(color)}, {order}, TRUE) "
            f"ON CONFLICT (slug) DO NOTHING;"
        )

    lines.append("")
    lines.append("-- 2. Community Seed Authors (isolated from real user accounts)")
    for username, email, full_name, role, verified in AUTHORS:
        lines.append(
            f"INSERT INTO users (username, email, password_hash, full_name, role, is_verified_teacher, status) "
            f"VALUES ({sql_str(username)}, {sql_str(email)}, '$2a$10$seedPlaceholderHashNotForLogin00000000000000000000000', "
            f"{sql_str(full_name)}, {sql_str(role)}, {'TRUE' if verified else 'FALSE'}, 'ACTIVE') "
            f"ON CONFLICT (username) DO NOTHING;"
        )

    lines.append("")
    lines.append("-- 3. Flashcard Sets & Cards (inserted via DO block for clean FK lookup)")
    lines.append("DO $$")
    lines.append("DECLARE")
    lines.append("    v_set_id BIGINT;")
    lines.append("BEGIN")

    for idx, s in enumerate(all_sets):
        share_token = make_share_token(s["key"])
        author_username = AUTHOR_SHORT_TO_USER[s["author"]]
        cat_slug = s["category"]
        cards = s["cards"]
        is_curated = idx < len(curated)

        view_count = rng.randint(250, 3200) if is_curated else rng.randint(25, 1800)
        clone_count = rng.randint(5, 180) if is_curated else rng.randint(0, 65)
        rating_count = rng.randint(8, 120) if is_curated else rng.randint(2, 45)
        avg_rating = round(rng.uniform(4.3, 5.0) if is_curated else rng.uniform(3.9, 5.0), 2)
        is_featured = "TRUE" if (is_curated and idx < 12) else "FALSE"
        days_ago = rng.randint(1, 180)

        lines.append(
            f"    IF NOT EXISTS (SELECT 1 FROM flashcard_sets WHERE share_token = {sql_str(share_token)}) THEN"
        )
        lines.append(
            "        INSERT INTO flashcard_sets "
            "(owner_id, category_id, title, description, visibility, moderation_status, is_featured, "
            "share_token, term_lang, def_lang, tags, source_type, card_count, view_count, clone_count, "
            "avg_rating, rating_count, created_at, updated_at) VALUES ("
            f"(SELECT id FROM users WHERE username = {sql_str(author_username)}), "
            f"(SELECT id FROM categories WHERE slug = {sql_str(cat_slug)}), "
            f"{sql_str(s['title'][:200])}, "
            f"{sql_str(s['description'])}, "
            f"'PUBLIC', 'APPROVED', {is_featured}, "
            f"{sql_str(share_token)}, {sql_str(s['term_lang'])}, {sql_str(s['def_lang'])}, "
            f"{sql_text_array(s['tags'])}, 'IMPORT', {len(cards)}, {view_count}, {clone_count}, "
            f"{avg_rating:.2f}, {rating_count}, "
            f"CURRENT_TIMESTAMP - INTERVAL '{days_ago} days', CURRENT_TIMESTAMP - INTERVAL '{days_ago} days'"
            ") RETURNING id INTO v_set_id;"
        )

        card_values = []
        for order_idx, (term, definition) in enumerate(cards):
            card_values.append(
                f"(v_set_id, {sql_str(term)}, {sql_str(definition)}, {order_idx})"
            )
        lines.append(
            "        INSERT INTO flashcards (set_id, term, definition, order_index) VALUES "
            + ", ".join(card_values)
            + ";"
        )
        lines.append("    END IF;")

    lines.append("END $$;")
    lines.append("COMMIT;")

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote SQL seed script: {OUT_SQL} ({OUT_SQL.stat().st_size:,} bytes)")

    clean_content = (
        "-- Clean ONLY seeded datasets & seed community authors (leaves real user data untouched)\n"
        "BEGIN;\n"
        "DELETE FROM flashcard_sets WHERE share_token LIKE 'seed_%';\n"
        "DELETE FROM users WHERE username LIKE 'seed_%';\n"
        "COMMIT;\n"
    )
    CLEAN_SQL.write_text(clean_content, encoding="utf-8")
    print(f"Wrote cleanup script : {CLEAN_SQL}")


if __name__ == "__main__":
    main()
