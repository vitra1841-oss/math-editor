# Trình Soạn Thảo Công Thức Toán Học WYSIWYG với Trợ Lý AI Gemini

Một ứng dụng web soạn thảo văn bản toán học WYSIWYG trực quan và mạnh mẽ, được xây dựng bằng **React**, **Vite**, **Tiptap**, và **MathQuill**. Dự án cho phép soạn thảo các công thức trực quan và tự động trích xuất công thức từ hình ảnh nhờ Google Gemini AI.

---

## 🚀 Tính Năng Nổi Bật

### 1. Soạn Thảo Công Thức Trực Quan (MathQuill & KaTeX)
- **Soạn thảo trực quan:** Nhập liệu và chỉnh sửa trực tiếp các công thức toán học dễ dàng theo thời gian thực (WYSIWYG) thay vì gõ mã code thô.
- **Hiển thị KaTeX:** Hiển thị công thức toán học sắc nét và tốc độ cao.
- **Mẫu công thức:** Chèn nhanh các biểu thức và ký hiệu toán học phổ biến qua thanh công cụ có sẵn.

### 2. Trợ Lý Toán Học AI (Gemini OCR)
- **Sức mạnh từ Gemini AI:** Sử dụng mô hình `gemini-2.5-flash-lite` của Google để nhận diện và dịch công thức toán từ hình ảnh sang văn bản.
- **Tải ảnh tiện lợi:** Hỗ trợ tải tệp ảnh lên, kéo thả ảnh hoặc dán ảnh trực tiếp từ bộ nhớ tạm (`Ctrl + V`) để tự động chuyển đổi sang mã LaTeX và chèn vào trang.

---

## 💻 Hướng Dẫn Cài Đặt và Chạy Dự Án

### 1. Tải mã nguồn về máy (Clone)
```bash
git clone https://github.com/vitra1841-oss/math-editor.git
cd math-editor
```

### 2. Lấy khóa API Key (Gemini hoặc Groq)
Để tính năng nhận diện AI hoạt động, bạn cần một mã API Key miễn phí. Bạn có thể chọn dùng Google Gemini hoặc Groq:

**Lựa chọn A: Google Gemini (Khuyên dùng cho người mới)**
*Dễ dàng lấy key, nhưng hạn mức miễn phí thấp và tốc độ phản hồi chậm hơn.*
1. Truy cập vào trang web [Google AI Studio](https://aistudio.google.com/).
2. Đăng nhập bằng tài khoản Google và click vào **Get API Key**.
3. Tạo khóa và sao chép (bắt đầu bằng `AIzaSy...`).

**Lựa chọn B: Groq (Mô hình Llama 4 Vision siêu tốc)**
*Tốc độ phản hồi siêu nhanh và hạn mức miễn phí rất cao, lý tưởng khi dùng nhiều.*
1. Truy cập vào [GroqCloud](https://console.groq.com/keys).
2. Đăng nhập và tạo một API Key.
3. Sao chép khóa được tạo ra (bắt đầu bằng `gsk_...`). Hệ thống sẽ tự động nhận diện tiền tố này và chuyển sang dùng Groq API!

### 3. Cấu Hình Biến Môi Trường
1. Nhân bản tệp `.env.example` và đặt tên tệp mới là `.env`:
   - **Linux/macOS (Terminal) & Windows (Git Bash):**
     ```bash
     cp .env.example .env
     ```
   - **Windows (Command Prompt):**
     ```cmd
     copy .env.example .env
     ```
   - **Windows (PowerShell):**
     ```powershell
     Copy-Item .env.example .env
     ```
   - *Hoặc đơn giản là copy và đổi tên `.env.example` thành `.env` bằng File Explorer/Finder.*
2. Mở tệp `.env` vừa tạo và thay thế `your_gemini_api_key_here` bằng khóa API Key bạn vừa sao chép:
   ```env
   VITE_GEMINI_API_KEY=AIzaSy...
   ```

### 4. Cài Đặt Thư Viện
```bash
npm install
```

### 5. Khởi Chạy Dự Án
```bash
npm run dev
```
Mở trình duyệt và truy cập theo đường dẫn hiển thị ở terminal (thường là `http://localhost:5173`).

---

## ⚡ Khởi Động Nhanh Trên Windows (Tùy Chọn)
Nếu bạn đang sử dụng hệ điều hành Windows, dự án đã đi kèm một tập lệnh tự động hóa giúp thiết lập, cài đặt và khởi động chỉ với một cú click chuột:
1. Nhấp đúp chuột vào tệp **`run.bat`** ở thư mục gốc của dự án.
2. Tập lệnh sẽ tự động nhân bản file `.env` (nếu chưa có), kiểm tra và tự động chạy `npm install` (trong lần chạy đầu tiên), và khởi động máy chủ lập trình Vite!
3. Mở file `.env` ra và dán `VITE_GEMINI_API_KEY` của bạn vào bất cứ khi nào sẵn sàng.

---

## 💡 Hướng Dẫn Sử Dụng Trợ Lý Nhận Diện Công Thức AI
1. Nhấp chọn nút **Import from Image** tại tab **Home** trên thanh công cụ Ribbon trên cùng để mở bảng điều khiển AI bên phải.
2. Kéo thả, tải lên hoặc dán (`Ctrl + V`) hình ảnh chứa công thức toán học vào khung của bảng điều khiển AI.
3. Trí tuệ nhân tạo sẽ tự động trích xuất các công thức toán và chèn chúng vào văn bản dưới dạng khối MathQuill có thể chỉnh sửa ngay tại vị trí con trỏ chuột.

---

## 📄 Giấy Phép
Dự án được phát hành dưới dạng mã nguồn mở.
