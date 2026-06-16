# WYSIWYG Math Editor with AI Assistant

A simple yet powerful web-based WYSIWYG Math Editor built with **React**, **Vite**, **Tiptap**, and **MathQuill**. It allows users to write mathematical formulas visually and extract equations from images using AI.

---

## 🚀 Key Features

### 1. Visual Equation Editing (MathQuill & KaTeX)
- **WYSIWYG Math Editing:** Input and edit complex math formulas visually in real-time, just like typing standard text.
- **KaTeX Rendering:** Fast and clean rendering of mathematical equations.
- **Formula Templates:** Quick-insert buttons for common mathematical templates.

### 2. AI Math Assistant (OCR)
- **Powered by AI:** Uses advanced AI models to recognize and extract math formulas from images.
- **Easy Import:** Supports uploading image files, dragging & dropping, or pasting images directly (`Ctrl + V`) to automatically extract and insert equations as LaTeX.

---

## 💻 Getting Started

### 1. Clone the repository
```bash
git clone https://github.com/vitra1841-oss/math-editor.git
cd math-editor
```

### 2. Get an API Key
To use the AI Assistant, you need a free API Key. You can choose either Google Gemini or Groq:

**Option A: Google Gemini**
1. Go to [Google AI Studio](https://aistudio.google.com/).
2. Log in with your Google account and click **Get API Key**.
3. Create a key and copy it.

**Option B: Groq**
1. Go to [GroqCloud](https://console.groq.com/keys).
2. Log in and create an API Key.
3. Copy the generated key.

### 3. Run the Project
- **Windows:** Double-click **`run.bat`**. This will handle installation, create a desktop shortcut, and open the editor in your browser.
- **Manual:**
  ```bash
  npm install
  npm run dev
  ```
Open your browser and navigate to `http://localhost:5173`.

### 4. Configure API Key
Once the application is running, go to the **File** tab and enter your API Key in the settings panel.

---

## 💡 How to Use the AI Math Assistant
1. Click the **Import from Image** button in the **Home** tab of the Ribbon toolbar.
2. Drag and drop, upload, or paste (`Ctrl + V`) an image of mathematical formulas into the side panel.
3. The AI will extract the equations and insert them as editable MathQuill formulas at your cursor position.

---

## 📄 License
This project is open-source.
