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

---

## 5. Phase 4 / Sau Phase 5 — Chatbot EMind truy cập Lịch sử & Tiến độ Học tập Cá nhân hóa
- **Bối cảnh & Mục tiêu**: Cho phép Chatbot **EMind** trả lời chính xác các câu hỏi về tiến độ học trong ngày, tiến độ xuyên suốt, tỷ lệ đúng theo từng chế độ học (`Flashcard`, `Learn`, `Write`, `Spell`, `Test`, `Match`...) và gợi ý các thẻ hay quên nhất (điểm khác biệt cá nhân hóa vượt trội so với Quizlet).
- **Lý do đưa vào Nợ Kỹ thuật / Backlog**: Cần hoàn thiện đầy đủ dữ liệu học tập thật từ **Phase 5** (FSRS + DKT + các chế độ học liệu) trước khi nối đồng bộ vào Chatbot.
- **Nguyên tắc & Thiết kế kỹ thuật dự kiến**:
  1. **Chỉ tổng hợp dữ liệu tóm tắt (Aggregated Summary), không bơm raw logs**: Spring Boot ([AiChatService.java](file:///d:/Elearning-system/backend-springboot/src/main/java/com/elearning/module/chatbot/service/AiChatService.java)) chỉ tổng hợp 1 block gọn (~150–250 tokens) gồm: số thẻ đã ôn / đến hạn trong ngày, tổng số thẻ thành thạo / đang học xuyên suốt, thống kê tỷ lệ đúng theo từng chế độ học, và Top 5–8 thẻ hay sai/quên nhất (`lapses`/`difficulty` cao) để tránh tốn token và không vượt giới hạn TPM của Groq/OpenRouter.
  2. **Bơm ngữ cảnh theo nhu cầu (On-demand)**: Chỉ query và đính kèm block `[TIẾN ĐỘ HỌC TẬP CỦA NGƯỜI DÙNG]` khi câu hỏi liên quan đến lịch sử/tiến độ/kế hoạch ôn tập; không bơm vào các câu hỏi kiến thức STEM/Ngoại ngữ/Quiz/Tạo bộ thẻ thông thường.
  3. **Cô lập bảo mật theo `userId`**: Lấy `userId` trực tiếp từ JWT trên Spring Boot, không gửi thông tin định danh nhạy cảm (email, mật khẩu...) sang LLM.

---

## 6. Phase 5 & Phase 6 — Web Frontend: Hiển thị ảnh thẻ trên các trang Tổng kết / Kết quả (Result & Summary Screens)
- **Vấn đề**: Hiện tại giao diện chơi/học chính của các chế độ (`Flashcard`, `Learn`, `Test`, `Match`, `Blast`, `Gems`, `Blocks` và các chế độ `Live`: *Match Live, Blast Live, Classic/Team Live*) đã hỗ trợ hiển thị mặt thẻ chứa ảnh và cả ảnh + chữ, nhưng **các màn hình Tổng kết / Kết quả (Result / Review / Missed Cards)** sau khi hoàn thành phiên học hoặc ván chơi vẫn chỉ hiển thị text (dẫn đến các thẻ chỉ có ảnh hiển thị `...` hoặc thiếu ảnh minh họa).
- **Hướng xử lý dự kiến**:
  - Đưa `imageUrl` (và `promptSide` nếu có) vào danh sách thẻ sai/đúng ở các màn kết quả (bao gồm cả `attemptReviews` trong Live Game DTO từ Backend).
  - Tạo một component hiển thị mặt thẻ dùng chung (`CardFacePreview.jsx`) gọi `parseCardMedia` + `isPlaceholderCardText` để render đồng nhất ảnh / ảnh+chữ / chữ trên toàn bộ các trang kết quả của Web & Android.
