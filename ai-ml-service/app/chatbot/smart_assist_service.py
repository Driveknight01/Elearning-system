import asyncio
import base64
import io
import json
import logging
import mimetypes
import xml.etree.ElementTree as ET
import zipfile
from typing import Any, Dict, List, Optional, Tuple

import httpx
from fastapi import HTTPException, UploadFile

from app.core.config import settings

logger = logging.getLogger(__name__)

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
MAX_TEXT_CHARS = 30_000
MAX_INLINE_BYTES = 12 * 1024 * 1024  # 12 MB per binary file
MAX_EXTRACTED_IMAGES = 20


def _extract_docx(content: bytes) -> Tuple[str, List[Tuple[str, bytes, str]]]:
    """
    Extracts paragraph/table text and embedded raster images in TRUE document reading order
    by resolving word/_rels/document.xml.rels and inserting inline markers
    `[HÌNH ẢNH TRONG TÀI LIỆU: image_index=X]` right where each image appears,
    along with nearby caption/heading context for accurate card-to-image matching.
    """
    lines: List[str] = []
    # Each entry: {"mime": str, "bytes": bytes, "line_idx": int}
    ordered_images: List[Dict[str, Any]] = []
    seen_media_paths: Dict[str, int] = {}

    try:
        with zipfile.ZipFile(io.BytesIO(content)) as zf:
            namelist_set = set(zf.namelist())

            # 1. Build relationship map rId -> zip path (e.g. "word/media/image3.png")
            rid_to_path: Dict[str, str] = {}
            if "word/_rels/document.xml.rels" in namelist_set:
                rels_root = ET.fromstring(zf.read("word/_rels/document.xml.rels"))
                for rel in rels_root:
                    rid = rel.attrib.get("Id")
                    target = rel.attrib.get("Target", "")
                    if not rid or not target:
                        continue
                    normalized = target.lstrip("/")
                    if normalized.startswith("../"):
                        normalized = normalized[3:]
                    elif not normalized.startswith("word/"):
                        normalized = f"word/{normalized}"
                    rid_to_path[rid] = normalized

            # 2. Walk word/document.xml in exact reading order
            if "word/document.xml" in namelist_set:
                root = ET.fromstring(zf.read("word/document.xml"))
                w_ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
                a_ns = "http://schemas.openxmlformats.org/drawingml/2006/main"
                r_ns = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                v_ns = "urn:schemas-microsoft-com:vml"

                for para in root.findall(f".//{{{w_ns}}}p"):
                    runs = [t.text for t in para.findall(f".//{{{w_ns}}}t") if t.text]
                    text_line = "".join(runs).strip()
                    if text_line:
                        lines.append(text_line)

                    # Find embedded images in this paragraph (DrawingML + legacy VML)
                    para_rids: List[str] = []
                    for blip in para.findall(f".//{{{a_ns}}}blip"):
                        rid = blip.attrib.get(f"{{{r_ns}}}embed")
                        if rid:
                            para_rids.append(rid)
                    for vimg in para.findall(f".//{{{v_ns}}}imagedata"):
                        rid = vimg.attrib.get(f"{{{r_ns}}}id")
                        if rid:
                            para_rids.append(rid)

                    for rid in para_rids:
                        media_path = rid_to_path.get(rid)
                        if not media_path or media_path not in namelist_set:
                            continue
                        lower = media_path.lower()
                        if not lower.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif")):
                            continue

                        if media_path in seen_media_paths:
                            existing_idx = seen_media_paths[media_path]
                            lines.append(f"[HÌNH ẢNH TRONG TÀI LIỆU: image_index={existing_idx}]")
                            continue

                        if len(ordered_images) >= MAX_EXTRACTED_IMAGES:
                            continue

                        img_bytes = zf.read(media_path)
                        # Skip tiny decorative bullets/icons (< 2 KB)
                        if not (2048 <= len(img_bytes) <= 5 * 1024 * 1024):
                            continue

                        idx = len(ordered_images)
                        seen_media_paths[media_path] = idx
                        mime = mimetypes.guess_type(media_path)[0] or "image/png"
                        marker_line_idx = len(lines)
                        lines.append(f"[HÌNH ẢNH TRONG TÀI LIỆU: image_index={idx}]")
                        ordered_images.append({
                            "mime": mime,
                            "bytes": img_bytes,
                            "line_idx": marker_line_idx,
                        })

            # Fallback if document.xml had no mapped images (e.g. non-standard rels)
            if not ordered_images:
                for name in sorted(zf.namelist()):
                    if not name.startswith("word/media/"):
                        continue
                    lower = name.lower()
                    if lower.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif")):
                        img_bytes = zf.read(name)
                        if 2048 <= len(img_bytes) <= 5 * 1024 * 1024:
                            mime = mimetypes.guess_type(name)[0] or "image/png"
                            ordered_images.append({
                                "mime": mime,
                                "bytes": img_bytes,
                                "line_idx": -1,
                            })
                            if len(ordered_images) >= MAX_EXTRACTED_IMAGES:
                                break
    except Exception as exc:
        logger.warning("Failed to parse DOCX file: %s", exc)

    # 3. Attach nearby caption/heading text (up to 2 non-marker lines before & after) to each image
    images_with_context: List[Tuple[str, bytes, str]] = []
    for item in ordered_images:
        pos = item["line_idx"]
        nearby: List[str] = []
        if pos >= 0:
            before = [
                lines[i] for i in range(max(0, pos - 3), pos)
                if not lines[i].startswith("[HÌNH ẢNH TRONG TÀI LIỆU:")
            ][-2:]
            after = [
                lines[i] for i in range(pos + 1, min(len(lines), pos + 4))
                if not lines[i].startswith("[HÌNH ẢNH TRONG TÀI LIỆU:")
            ][:2]
            nearby = before + after
        context_snippet = " | ".join(nearby)[:260]
        images_with_context.append((item["mime"], item["bytes"], context_snippet))

    logger.info("DOCX parsed in reading order: %d text lines, %d embedded images", len(lines), len(images_with_context))
    return "\n".join(lines), images_with_context


def _to_data_url(mime: str, raw: bytes) -> str:
    b64 = base64.b64encode(raw).decode("ascii")
    return f"data:{mime};base64,{b64}"


def _is_likely_gibberish(text: str) -> bool:
    """Quick heuristic to detect keyboard-mash strings like 'avaivdavsavvaasvvasav' when no files are attached."""
    cleaned = (text or "").strip()
    if len(cleaned) < 2:
        return True
    # Must contain at least one letter
    if not any(ch.isalpha() for ch in cleaned):
        return True
    tokens = cleaned.split()
    # Single long ASCII-only token with very low unique-char ratio or long consonant runs
    if len(tokens) == 1 and cleaned.isascii():
        word = cleaned.lower()
        if len(word) >= 10 and len(set(word)) <= 5:
            return True
        vowels = sum(1 for c in word if c in "aeiouy")
        if len(word) >= 6 and vowels == 0:
            return True
    return False


def _build_system_instruction(
    title: str,
    term_lang: str,
    def_lang: str,
    existing_terms: List[str],
    image_count: int,
    has_files: bool,
    selected_cards: List[Dict[str, Any]],
) -> str:
    lang_names = {
        "en": "Tiếng Anh (English)",
        "vi": "Tiếng Việt (Vietnamese)",
        "ja": "Tiếng Nhật (Japanese)",
        "zh": "Tiếng Trung (Chinese)",
        "ko": "Tiếng Hàn (Korean)",
        "fr": "Tiếng Pháp (French)",
        "de": "Tiếng Đức (German)",
        "es": "Tiếng Tây Ban Nha (Spanish)",
        "math": "Ký hiệu Toán học",
        "chem": "Ký hiệu Hóa học",
    }
    term_lang_desc = lang_names.get(term_lang, term_lang or "tự động theo yêu cầu")
    def_lang_desc = lang_names.get(def_lang, def_lang or "tự động theo yêu cầu")

    if selected_cards:
        cards_json = json.dumps(selected_cards, ensure_ascii=False)
        return (
            "Bạn là Smart Assist — trợ lý chỉnh sửa & dịch thẻ Flashcard của ELearner (SmartFlash).\n"
            f"Người dùng đã CHỌN sẵn {len(selected_cards)} thẻ để chỉnh sửa/dịch theo yêu cầu:\n"
            f"{cards_json}\n"
            "Quy tắc bắt buộc:\n"
            "- Chỉnh sửa, viết lại, rút gọn hoặc dịch ĐÚNG các thẻ được chọn trên theo đúng yêu cầu của người dùng.\n"
            "- Mỗi phần tử trả về trong `cards` BẮT BUỘC giữ nguyên `target_index` đúng bằng `index` của thẻ gốc tương ứng.\n"
            "- Không tự ý thêm thẻ ngoài danh sách đã chọn (trừ khi người dùng yêu cầu rõ ràng).\n"
            "- Nếu yêu cầu của người dùng là chuỗi ký tự vô nghĩa/linh tinh không hiểu được, trả về `{\"cards\": []}`.\n"
            "- Đặt `image_index` = -1 nếu không thay đổi ảnh.\n"
            "- Chỉ trả về JSON hợp lệ theo schema được chỉ định."
        )

    existing_block = ""
    if existing_terms:
        sample = ", ".join(existing_terms[:40])
        existing_block = f"\n- KHÔNG tạo trùng lặp với các thuật ngữ đã có sẵn trong bộ thẻ: [{sample}]."

    image_block = ""
    if image_count > 0:
        image_block = (
            f"\n- HÌNH ẢNH TRONG TÀI LIỆU: Có {image_count} hình ảnh/sơ đồ đính kèm (đánh số `image_index` từ 0 đến {image_count - 1}). "
            "Trong văn bản tài liệu đã đánh dấu chính xác vị trí xuất hiện của từng ảnh bằng thẻ `[HÌNH ẢNH TRONG TÀI LIỆU: image_index=X]`, "
            "và mỗi ảnh đính kèm đều có chú thích/ngữ cảnh ngay xung quanh ảnh. "
            "QUY TẮC KHỚP ẢNH CHÍNH XÁC:\n"
            "  1. Hãy ĐỌC KỸ tiêu đề/nội dung bên trong ảnh X VÀ đối chiếu với vị trí `[HÌNH ẢNH TRONG TÀI LIỆU: image_index=X]` trong văn bản.\n"
            "  2. CHỈ gán `image_index = X` khi ảnh X minh họa TRỰC TIẾP và ĐÚNG CHÍNH XÁC khái niệm/sơ đồ của thẻ đó (ví dụ: thẻ về DKT chỉ gắn sơ đồ DKT, thẻ về FSRS chỉ gắn biểu đồ FSRS).\n"
            "  3. TUYỆT ĐỐI KHÔNG gắn nhầm ảnh của phần khác, không đoán bừa, không dùng một ảnh cho nhiều thẻ không liên quan. Nếu không có ảnh nào khớp trực tiếp với thẻ, BẮT BUỘC đặt `image_index = -1`."
        )

    gibberish_rule = (
        "\n- XỬ LÝ YÊU CẦU LINH TINH KHI CÓ TỆP ĐÍNH KÈM: Nếu yêu cầu văn bản của người dùng trống hoặc chỉ là ký tự vô nghĩa/linh tinh (ví dụ 'asdasd', 'avaivdav'), "
        "hãy bỏ qua chuỗi vô nghĩa đó và TỰ ĐỘNG tìm trong tệp đính kèm đúng 5 khái niệm (thuật ngữ – định nghĩa) quan trọng nhất để tạo 5 thẻ Flashcard."
        if has_files
        else "\n- XỬ LÝ YÊU CẦU VÔ NGHĨA (KHÔNG CÓ TỆP ĐÍNH KÈM): Nếu yêu cầu của người dùng là chuỗi ký tự linh tinh, gõ bừa không có nghĩa (ví dụ 'avaivdavsav', 'asdfgh', 'xyz123') "
        "hoặc không xác định được chủ đề học tập hợp lệ, BẮT BUỘC trả về mảng rỗng `{\"cards\": []}` — TUYỆT ĐỐI KHÔNG tự bịa thẻ từ chuỗi vô nghĩa."
    )

    return (
        "Bạn là Smart Assist — trợ lý tạo thẻ Flashcard học tập thông minh của hệ thống ELearner (SmartFlash).\n"
        "Nhiệm vụ: dựa vào yêu cầu của người dùng và nội dung tài liệu đính kèm (nếu có), hãy trích xuất/tạo danh sách thẻ Flashcard chất lượng cao.\n"
        "Quy tắc bắt buộc:\n"
        "- Mỗi thẻ gồm `term` (thuật ngữ/khái niệm/câu hỏi ngắn gọn, rõ ràng) và `definition` (định nghĩa/giải thích chính xác, súc tích), và `target_index` = -1.\n"
        f"- Tiêu đề bộ thẻ hiện tại: '{title or '(chưa đặt)'}'.\n"
        f"- Ngôn ngữ mặt Thuật ngữ (term): {term_lang_desc}.\n"
        f"- Ngôn ngữ mặt Định nghĩa (definition): {def_lang_desc}.\n"
        "- Nếu người dùng chỉ định rõ số lượng thẻ (ví dụ 'tạo 4 thẻ', '10 từ vựng'), hãy tạo ĐÚNG số lượng đó; nếu không chỉ định, mặc định tạo 5 thẻ chất lượng nhất."
        f"{gibberish_rule}"
        f"{existing_block}"
        f"{image_block}\n"
        "- Chỉ trả về JSON hợp lệ theo schema được chỉ định."
    )


async def generate_smart_assist_cards(
    prompt: str,
    model_tier: str = "standard",
    title: str = "",
    term_lang: str = "",
    def_lang: str = "",
    existing_terms: Optional[List[str]] = None,
    selected_cards: Optional[List[Dict[str, Any]]] = None,
    files: Optional[List[UploadFile]] = None,
) -> Dict[str, Any]:
    api_key = (settings.GEMINI_API_KEY or "").strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        raise HTTPException(
            status_code=503,
            detail="Chưa cấu hình GEMINI_API_KEY trong ai-ml-service/.env. Vui lòng thêm khóa Gemini API để sử dụng Trợ lý thông minh.",
        )

    model_name = (
        settings.GEMINI_PREMIUM_MODEL
        if (model_tier or "").strip().lower() == "premium"
        else settings.GEMINI_MODEL
    )

    parts: List[Dict[str, Any]] = []
    extracted_image_data_urls: List[str] = []
    document_texts: List[str] = []

    for up in files or []:
        raw = await up.read()
        if not raw:
            continue
        filename = up.filename or "file"
        lower = filename.lower()
        mime = (up.content_type or mimetypes.guess_type(filename)[0] or "").lower()

        if lower.endswith(".docx") or "wordprocessingml" in mime:
            doc_text, doc_images = _extract_docx(raw)
            if doc_text:
                document_texts.append(f"=== Nội dung tệp {filename} ===\n{doc_text}")
            for img_mime, img_bytes, img_context in doc_images:
                if len(extracted_image_data_urls) < MAX_EXTRACTED_IMAGES:
                    idx = len(extracted_image_data_urls)
                    extracted_image_data_urls.append(_to_data_url(img_mime, img_bytes))
                    ctx_note = f" — ngữ cảnh gần ảnh: {img_context}" if img_context else ""
                    parts.append({"text": f"[Hình ảnh đính kèm image_index={idx} từ tệp {filename}{ctx_note}]"})
                    parts.append({
                        "inlineData": {
                            "mimeType": img_mime,
                            "data": base64.b64encode(img_bytes).decode("ascii"),
                        }
                    })
        elif lower.endswith((".txt", ".md", ".csv")) or mime.startswith("text/"):
            decoded = raw.decode("utf-8", errors="ignore").strip()
            if decoded:
                document_texts.append(f"=== Nội dung tệp {filename} ===\n{decoded}")
        elif lower.endswith(".pdf") or mime == "application/pdf":
            if len(raw) <= MAX_INLINE_BYTES:
                parts.append({"text": f"[Tài liệu PDF đính kèm: {filename}]"})
                parts.append({
                    "inlineData": {
                        "mimeType": "application/pdf",
                        "data": base64.b64encode(raw).decode("ascii"),
                    }
                })
        elif mime.startswith("image/") or lower.endswith((".png", ".jpg", ".jpeg", ".webp")):
            if len(raw) <= MAX_INLINE_BYTES:
                resolved_mime = mime if mime.startswith("image/") else (mimetypes.guess_type(filename)[0] or "image/png")
                idx = len(extracted_image_data_urls)
                if len(extracted_image_data_urls) < MAX_EXTRACTED_IMAGES:
                    extracted_image_data_urls.append(_to_data_url(resolved_mime, raw))
                parts.append({"text": f"[Hình ảnh đính kèm image_index={idx}: {filename}]"})
                parts.append({
                    "inlineData": {
                        "mimeType": resolved_mime,
                        "data": base64.b64encode(raw).decode("ascii"),
                    }
                })

    selected_list = selected_cards or []
    has_attached_files = bool(document_texts) or len(parts) > 0
    if not has_attached_files and _is_likely_gibberish(prompt):
        raise HTTPException(
            status_code=422,
            detail="Đã xảy ra lỗi khi tạo thẻ. Hãy thử nhập nội dung khác hoặc tự tạo thẻ thủ công.",
        )

    combined_docs = "\n\n".join(document_texts)
    if len(combined_docs) > MAX_TEXT_CHARS:
        combined_docs = combined_docs[:MAX_TEXT_CHARS] + "\n...(đã rút gọn nội dung quá dài)"

    user_instruction_text = f"Yêu cầu của người dùng: {prompt.strip() or 'Tạo 5 thẻ học tập từ tài liệu đính kèm.'}"
    if selected_list:
        user_instruction_text += (
            "\n\nCác thẻ người dùng đã chọn để chỉnh sửa/dịch (trả về đúng target_index tương ứng):\n"
            + json.dumps(selected_list, ensure_ascii=False)
        )
    if combined_docs:
        user_instruction_text += f"\n\n{combined_docs}"
    parts.insert(0, {"text": user_instruction_text})

    system_text = _build_system_instruction(
        title=title,
        term_lang=term_lang,
        def_lang=def_lang,
        existing_terms=existing_terms or [],
        image_count=len(extracted_image_data_urls),
        has_files=has_attached_files,
        selected_cards=selected_list,
    )

    payload = {
        "systemInstruction": {
            "parts": [{"text": system_text}],
        },
        "contents": [
            {
                "role": "user",
                "parts": parts,
            }
        ],
        "generationConfig": {
            "temperature": 0.4,
            "responseMimeType": "application/json",
            "responseSchema": {
                "type": "OBJECT",
                "properties": {
                    "cards": {
                        "type": "ARRAY",
                        "items": {
                            "type": "OBJECT",
                            "properties": {
                                "term": {"type": "STRING"},
                                "definition": {"type": "STRING"},
                                "image_index": {"type": "INTEGER"},
                                "target_index": {"type": "INTEGER"},
                            },
                            "required": ["term", "definition"],
                        },
                    }
                },
                "required": ["cards"],
            },
        },
    }

    candidate_models: List[str] = []
    for candidate in (model_name, "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite"):
        if candidate and candidate not in candidate_models:
            candidate_models.append(candidate)

    resp = None
    active_model = model_name
    try:
        async with httpx.AsyncClient(timeout=55.0) as client:
            for candidate in candidate_models:
                active_model = candidate
                url = f"{GEMINI_API_BASE}/{candidate}:generateContent?key={api_key}"
                # Retry once on transient 503/429 overload before falling back to next model
                for attempt in range(2):
                    resp = await client.post(url, json=payload)
                    if resp.status_code not in (429, 503):
                        break
                    if attempt == 0:
                        logger.warning(
                            "Gemini model '%s' returned %s (high demand), retrying in 1s...",
                            candidate,
                            resp.status_code,
                        )
                        await asyncio.sleep(1.0)
                if resp.status_code not in (404, 429, 503):
                    break
                logger.warning(
                    "Gemini model '%s' returned %s, trying next fallback model...",
                    candidate,
                    resp.status_code,
                )
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Gemini AI phản hồi quá thời gian. Vui lòng thử lại với nội dung ngắn hơn.")
    except httpx.HTTPError as exc:
        logger.error("Gemini HTTP error: %s", exc)
        raise HTTPException(status_code=502, detail="Không thể kết nối tới Gemini API.")

    model_name = active_model

    if resp.status_code >= 400:
        err_msg = ""
        try:
            err_msg = resp.json().get("error", {}).get("message", "")
        except Exception:
            err_msg = resp.text[:200]
        logger.error("Gemini API error %s: %s", resp.status_code, err_msg)
        if resp.status_code in (429, 503):
            raise HTTPException(
                status_code=503,
                detail="Máy chủ Gemini AI đang tạm thời quá tải. Vui lòng thử lại sau vài giây.",
            )
        raise HTTPException(
            status_code=502,
            detail=f"Gemini API trả lỗi ({resp.status_code}): {err_msg or 'Vui lòng kiểm tra GEMINI_API_KEY.'}",
        )

    data = resp.json()
    raw_text = ""
    try:
        candidates = data.get("candidates") or []
        if candidates:
            cand_parts = candidates[0].get("content", {}).get("parts") or []
            raw_text = "".join(p.get("text", "") for p in cand_parts).strip()
    except Exception:
        raw_text = ""

    if not raw_text:
        raise HTTPException(status_code=502, detail="Gemini không trả về nội dung thẻ nào.")

    # Strip accidental markdown code fences if any
    if raw_text.startswith("```"):
        raw_text = raw_text.strip("`").lstrip("json").strip()

    try:
        parsed = json.loads(raw_text)
    except json.JSONDecodeError as exc:
        logger.error("Failed to parse Gemini JSON output: %s | raw=%s", exc, raw_text[:300])
        raise HTTPException(status_code=502, detail="Định dạng dữ liệu AI trả về chưa hợp lệ. Vui lòng thử lại.")

    raw_cards = parsed.get("cards") if isinstance(parsed, dict) else []
    result_cards: List[Dict[str, Any]] = []
    seen_terms = (
        set()
        if selected_list
        else {t.strip().lower() for t in (existing_terms or []) if t and t.strip()}
    )

    for idx_pos, item in enumerate(raw_cards or []):
        if not isinstance(item, dict):
            continue
        term = str(item.get("term") or "").strip()
        definition = str(item.get("definition") or "").strip()
        if selected_list:
            if not term and not definition:
                continue
        else:
            if not term or not definition:
                continue
        key = term.lower()
        if not selected_list:
            if key in seen_terms:
                continue
            seen_terms.add(key)

        img_url: Optional[str] = None
        raw_idx = item.get("image_index")
        if raw_idx is not None:
            try:
                parsed_img_idx = int(raw_idx)
                if 0 <= parsed_img_idx < len(extracted_image_data_urls):
                    img_url = extracted_image_data_urls[parsed_img_idx]
            except (TypeError, ValueError):
                pass

        target_index: Optional[int] = None
        raw_target = item.get("target_index")
        if raw_target is not None:
            try:
                parsed_target = int(raw_target)
                if parsed_target >= 0:
                    target_index = parsed_target
            except (TypeError, ValueError):
                pass
        if target_index is None and selected_list and idx_pos < len(selected_list):
            fallback_idx = selected_list[idx_pos].get("index")
            if isinstance(fallback_idx, int) and fallback_idx >= 0:
                target_index = fallback_idx

        result_cards.append({
            "term": term,
            "definition": definition,
            "image_url": img_url,
            "target_index": target_index,
        })

    if not result_cards:
        raise HTTPException(
            status_code=422,
            detail="Đã xảy ra lỗi khi tạo thẻ. Hãy thử nhập nội dung khác hoặc tự tạo thẻ thủ công.",
        )

    return {
        "model_used": model_name,
        "cards": result_cards,
    }
