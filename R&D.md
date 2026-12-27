# R&D.md — Ý tưởng Nghiên cứu & Tính năng Mở rộng (Future Enhancements)

Tài liệu này lưu trữ các ý tưởng kỹ thuật và tính năng mở rộng ngoài phạm vi cốt lõi của [FEATURE.md](file:///D:/Elearning-system/FEATURE.md) để nghiên cứu và triển khai bổ sung sau khi hoàn thành đồ án chính.

---

## 1. Interactive Diagram (Thêm Sơ đồ tương tác — *Add Diagram*)

### 1.1. Tổng quan & Mục tiêu
Cho phép người tạo học phần tải lên **1 ảnh sơ đồ lớn** (bản đồ địa lý, giải phẫu cơ thể, cấu tạo tế bào, mạch điện, cấu trúc hệ thống...) và **gắn các ghim tọa độ (Pin / Hotspot)** trực tiếp lên ảnh. Mỗi ghim liên kết 1–1 với một thẻ `flashcard` (`term` – `definition`).

- **Lợi ích**: Hỗ trợ học trực quan cho các môn thiên về không gian/vị trí (Y khoa, Sinh học, Địa lý, Kỹ thuật).
- **Trạng thái**: `Backlog (R&D)` — chưa triển khai trong phạm vi chính.

---

### 1.2. Thiết kế CSDL dự kiến (PostgreSQL — Flyway Migration tương lai)
Không làm thay đổi cấu trúc 41 bảng hiện tại cho đến khi quyết định triển khai. Khi làm sẽ thêm migration mới:

1. **Mở rộng bảng `flashcard_sets`** (hoặc tách bảng `set_diagrams` nếu 1 bộ thẻ hỗ trợ nhiều sơ đồ):
   - `diagram_image_url VARCHAR(500)` — URL ảnh sơ đồ lưu tại `/uploads/diagrams/` hoặc Cloudinary.
   - `diagram_width INT`, `diagram_height INT` — kích thước gốc của ảnh để giữ tỷ lệ khung hình (*aspect ratio*).
2. **Mở rộng bảng `flashcards`**:
   - `diagram_shape JSONB` — lưu tọa độ **chuẩn hóa theo tỷ lệ phần trăm `[0.0, 1.0]`** để hiển thị chính xác trên mọi kích thước màn hình (Desktop, Tablet, Android):
     ```json
     // Dạng 1: Chấm ghim (Point / Pin)
     { "type": "POINT", "x": 0.425, "y": 0.612 }

     // Dạng 2: Vùng chữ nhật (Rectangle)
     { "type": "RECT", "x": 0.30, "y": 0.25, "w": 0.18, "h": 0.12 }

     // Dạng 3: Đa giác tự do (Polygon)
     { "type": "POLYGON", "points": [[0.12, 0.20], [0.22, 0.18], [0.25, 0.31]] }
     ```

---

### 1.3. Thiết kế API (Spring Boot — `flashcard` & `media` module)
- `POST /api/v1/media/upload?folder=diagrams`: Upload ảnh sơ đồ (giới hạn `<= 8MB`, định dạng PNG/JPG/WebP).
- `POST /api/v1/flashcard-sets` & `PUT /api/v1/flashcard-sets/{id}`: Bổ sung trường tùy chọn `diagramImageUrl` ở cấp bộ thẻ và `diagramShape` trong từng phần tử `cards[]`.
- `GET /api/v1/flashcard-sets/{id}`: Trả về `diagramImageUrl` + `diagramShape` kèm theo danh sách thẻ.

---

### 1.4. Thiết kế Giao diện & Tương tác (UI/UX)

#### A. Trang Tạo / Sửa bộ thẻ (`SetEditorPage` trên Web / `CreateEditSetActivity` trên Android)
- Nút **"+ Thêm sơ đồ (Add Diagram)"** phía trên danh sách thẻ.
- **Trình biên tập sơ đồ (`DiagramEditorCanvas`)**:
  - Khu vực hiển thị ảnh với lớp phủ **SVG Overlay** (`viewBox="0 0 100 100"` hoặc tọa độ chuẩn hóa `%`).
  - Công cụ thanh bên:
    1. **Ghim điểm (Pin)**: Click lên ảnh → tạo ghim mới + tự động mở popover nhập `Thuật ngữ` & `Định nghĩa` (đồng bộ ngay thành 1 dòng trong danh sách thẻ bên dưới).
    2. **Khoanh vùng (Rect / Polygon)**: Kéo chuột khoanh vùng chi tiết lớn.
    3. **Kéo thả chỉnh vị trí** & **Xóa ghim** (xóa ghim có tùy chọn giữ thẻ chữ hoặc xóa luôn thẻ).
    4. **Zoom / Pan** (phóng to/thu nhỏ) cho sơ đồ nhiều chi tiết nhỏ.

#### B. Tích hợp vào các Chế độ học
| Chế độ học | Cách hiển thị với bộ thẻ có Diagram |
| :--- | :--- |
| **Xem trước (`SetDetailPage`)** | Hiện ảnh sơ đồ với tất cả các ghim; rê chuột / bấm vào ghim nào sẽ highlight thẻ tương ứng bên dưới (và ngược lại). |
| **Thẻ ghi nhớ (`Flashcards`)** | Mặt trước: ảnh sơ đồ với **1 ghim phát sáng nổi bật** → lật mặt sau hiện `Thuật ngữ` + `Định nghĩa`. |
| **Học thích ứng (`Learn`) & Kiểm tra (`Test`)** | 2 dạng câu hỏi:<br>1. Hiện ảnh có 1 ghim sáng → chọn 1 trong 4 đáp án chữ (hoặc gõ từ).<br>2. Hiện tên thuật ngữ → **click trực tiếp đúng ghim trên ảnh** (*Map/Pin Click Question*). |
| **Ghép thẻ (`Match`)** | 1 bên là ảnh thu nhỏ có ghim sáng, 1 bên là ô chữ để ghép cặp. |

---

### 1.5. Lưu ý Kỹ thuật quan trọng khi triển khai
- **Bắt buộc lưu tọa độ chuẩn hóa `[0..1]`** thay vì pixel tuyệt đối để không bị lệch ghim giữa màn hình Desktop 1920px và điện thoại Android 360dp.
- **Che chữ gốc trên ảnh (Image Occlusion — nâng cao)**: Nếu ảnh tải lên đã có sẵn chú thích chữ, cho phép công cụ **che mờ/bôi đục vùng chữ (Blur/Mask Box)** tương tự Anki Image Occlusion.
- **Tương thích ngược**: Bộ thẻ không có `diagramImageUrl` hoạt động hoàn toàn bình thường như hiện tại, không ảnh hưởng dữ liệu cũ.
