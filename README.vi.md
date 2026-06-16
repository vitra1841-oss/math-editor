# Trình Soạn Thảo Công Thức Toán Học WYSIWYG với Trợ Lý AI

Một ứng dụng web soạn thảo văn bản toán học WYSIWYG trực quan và mạnh mẽ, được xây dựng bằng **React**, **Vite**, **Tiptap**, và **MathQuill**. Dự án cho phép soạn thảo các công thức trực quan và tự động trích xuất công thức từ hình ảnh nhờ AI.

---

## 🚀 Tính năng chính

### 1. Soạn thảo Công thức Trực quan (MathQuill & KaTeX)
- **Soạn thảo WYSIWYG:** Nhập và chỉnh sửa các công thức toán học phức tạp một cách trực quan trong thời gian thực.
- **Hiển thị KaTeX:** Hiển thị các công thức toán học nhanh chóng và sắc nét.
- **Mẫu công thức:** Các nút chèn nhanh cho các mẫu toán học phổ biến.

### 2. Trợ Lý Toán Học AI (OCR)
- **Sức mạnh từ AI:** Sử dụng các mô hình AI tiên tiến để nhận diện và trích xuất công thức toán từ hình ảnh.
- **Nhập dữ liệu dễ dàng:** Hỗ trợ tải tệp hình ảnh, kéo & thả, hoặc dán trực tiếp (`Ctrl + V`) để tự động trích xuất và chèn công thức dưới dạng LaTeX.

---

## 💻 Bắt đầu

### 1. Tải mã nguồn về máy (Clone)
```bash
git clone https://github.com/vitra1841-oss/math-editor.git
cd math-editor
```

### 2. Lấy mã API Key
Để sử dụng Trợ lý AI, bạn cần một mã API Key miễn phí. Bạn có thể chọn Google Gemini hoặc Groq:

**Lựa chọn A: Google Gemini**
1. Truy cập [Google AI Studio](https://aistudio.google.com/).
2. Đăng nhập bằng tài khoản Google và nhấp vào **Get API Key**.
3. Tạo mã và sao chép nó.

**Lựa chọn B: Groq**
1. Truy cập [GroqCloud](https://console.groq.com/keys).
2. Đăng nhập và tạo mã API Key.
3. Sao chép mã vừa tạo.

### 3. Chạy dự án
- **Windows:** Nhấp đúp vào tệp **`run.bat`**. Tệp này sẽ tự động cài đặt các thành phần cần thiết, tạo shortcut ngoài màn hình desktop và mở trình duyệt.
- **Thủ công:**
  ```bash
  npm install
  npm run dev
  ```
Mở trình duyệt và truy cập địa chỉ `http://localhost:5173`.

### 4. Cấu hình API Key
Sau khi ứng dụng đã chạy, hãy chuyển đến tab **File** và nhập mã API Key của bạn vào bảng cài đặt.

---

## 💡 Cách sử dụng Trợ lý Toán học AI
1. Nhấp vào nút **Import from Image** trong tab **Home** của thanh công cụ Ribbon.
2. Kéo thả, tải lên hoặc dán (`Ctrl + V`) hình ảnh chứa công thức toán học vào bảng bên cạnh.
3. AI sẽ trích xuất công thức và chèn chúng dưới dạng các công thức MathQuill có thể chỉnh sửa tại vị trí con trỏ của bạn.

---

## 📄 Giấy phép
Dự án này là mã nguồn mở.
