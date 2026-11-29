# TECH_DEBT.md — Danh sách Nợ Kỹ thuật (Technical Debt)

Tài liệu này ghi nhận các hạng mục còn hạn chế hoặc tạm hoãn để tối ưu, nâng cấp ở các giai đoạn tiếp theo.

---

## 1. Phase 3 — Mobile Android (`T3.11`: OCR & Tự động tách thẻ)
- **Vấn đề**: Tính năng nhận diện OCR tự động tách cặp `Term - Definition` trong [ScanDocumentActivity.java](file:///d:/Elearning-system/mobile-android/app/src/main/java/com/elearning/smartflash/ui/set/ScanDocumentActivity.java) và [card_parser.py](file:///d:/Elearning-system/ai-ml-service/app/ocr/card_parser.py) **vẫn chưa tốt**:
  - Độ chính xác nhận diện tiếng Việt có dấu giảm mạnh khi rơi vào fallback Google ML Kit on-device (do model Latin mặc định không tối ưu cho dấu tiếng Việt) hoặc khi ảnh đầu vào có độ phân giải thấp / kích thước nhỏ.
  - Bộ tách cặp tự động theo dấu phân cách & trục cột (`Global Column Split X`) vẫn có thể tách thiếu hoặc nhầm đối với ảnh chụp nghiêng, nền phức tạp, nhiều cột lồng nhau hoặc văn bản xuống dòng không đều.
- **Hướng xử lý dự kiến**:
  - Tiền xử lý ảnh trước khi OCR (upscale ảnh nhỏ, thêm viền trắng padding, tăng tương phản / khử nhiễu).
  - Tinh chỉnh pipeline `RapidOCR + VietOCR` hoặc ưu tiên Vision LLM (`Gemini Vision`) khi có cấu hình API key để trả về JSON chuẩn cặp `[{term, definition}]` chính xác hơn.
  - Bổ sung cơ chế hiển thị thông báo rõ nguyên nhân khi server `ai-ml-service` chưa kết nối được (thay vì âm thầm fallback khiến người dùng tưởng server đang nhận diện kém).

---

## 2. Phase 3 — Mobile Android & Web (`T3.10`: Trang chủ Active Learner)
- **Vấn đề**: Giao diện Active Learner và việc nối API tiến độ học thật + `/flashcard-sets/explore` trên [HomeFragment.java](file:///d:/Elearning-system/mobile-android/app/src/main/java/com/elearning/smartflash/ui/home/HomeFragment.java) (cùng Web `HomePage`) tạm hoãn.
- **Hướng xử lý dự kiến**: Hoàn thiện sau khi xong **Phase 5** (có dữ liệu học tập thật từ FSRS/DKT).

---

## 3. Phase 3 — Mobile Android (`T3.12`: Phát âm đa ngôn ngữ cho thẻ)
- **Vấn đề**: [TtsHelper.java](file:///d:/Elearning-system/mobile-android/app/src/main/java/com/elearning/smartflash/util/TtsHelper.java) hiện mới tối ưu giọng đọc cho **tiếng Anh** (Free Dictionary API + Google TTS) và **tiếng Việt** (tự động chuyển chuỗi ASCII không dấu từ `vi` sang `en`); các ngôn ngữ khác (Nhật, Hàn, Trung, Pháp, Đức, Nga...) chưa có nhận diện tự động theo ký tự/ngôn ngữ và chưa có giọng Neural TTS đồng nhất qua server (`edge-tts`).
- **Hướng xử lý dự kiến**:
  - Bổ sung nhận diện tự động theo bảng mã Unicode (CJK, Hangul, Kana, Cyrillic...) trong `detectEffectiveShortLang()` để đọc đúng ngôn ngữ ngay cả khi bộ thẻ không khai báo chuẩn `termLang`/`defLang`.
  - Tích hợp endpoint Neural TTS (`edge-tts`) trên `ai-ml-service` + cache `.mp3` ở Backend để phát âm tự nhiên cho mọi ngôn ngữ.

---

## 4. Tương lai — Phân hệ Sách Giáo khoa Thông minh ("Textbook 2.0" & Step-by-Step Solutions)
- **Bối cảnh & Mong muốn**: Tính năng tương tự *Textbook Solutions / Explanations* của Quizlet: xem sách giáo khoa số hóa theo mục lục cây (Chương -> Bài -> Bài tập) kèm lời giải từng bước (Step-by-step).
- **Lý do đưa vào Nợ Kỹ thuật / Backlog**:
  - Tránh làm loãng lộ trình lõi hiện tại (FSRS-4.5, Adaptive Learning, Minigames, Classroom & Admin).
  - Khắc phục rủi ro thiếu dữ liệu bài tập thực tế và bản quyền sách bằng cách thiết kế giải pháp công nghệ hiện đại hơn Quizlet truyền thống.
- **Thiết kế & Giải pháp kỹ thuật dự kiến (Khi kích hoạt làm)**:
  1. **Kiến trúc CSDL PostgreSQL (`V4__textbooks.sql`)**: 5 bảng phân cấp (`textbooks`, `textbook_chapters`, `textbook_sections`, `textbook_exercises`, `textbook_solutions` với cột `steps JSONB` hỗ trợ công thức Toán LaTeX `KaTeX`).
  2. **AI Step-by-Step Solver (`ai-ml-service`)**: Cho phép người dùng/giáo viên chụp ảnh hoặc gõ đề bài tập, AI (LLM) tự động phân tích và sinh 3 bước giải chi tiết chuẩn LaTeX và JSON để xuất bản.
  3. **Cầu nối hệ sinh thái Flashcard**: Tính năng 1-click chuyển đổi các thuật ngữ/công thức từ bài tập sách giáo khoa thành bộ Flashcard để học theo FSRS.
  4. **Clients**: Web Tree Catalog + Step View và Android `TextbookDetailActivity` (Expandable list / ViewPager2).
