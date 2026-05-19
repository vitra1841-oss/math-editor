# WYSIWYG Math Editor with Gemini AI Assistant

A simple yet powerful web-based WYSIWYG Math Editor built with **React**, **Vite**, **Tiptap**, and **MathQuill**. It allows users to write mathematical formulas visually and extract equations from images using Google Gemini AI.

---

## 🚀 Key Features

### 1. Visual Equation Editing (MathQuill & KaTeX)
- **WYSIWYG Math Editing:** Input and edit complex math formulas visually in real-time, just like typing standard text.
- **KaTeX Rendering:** Fast and clean rendering of mathematical equations.
- **Formula Templates:** Quick-insert buttons for common mathematical templates.

### 2. AI Math Assistant (Gemini OCR)
- **Powered by Gemini AI:** Uses the Google `gemini-2.5-flash-lite` model to recognize and extract math formulas from images.
- **Easy Import:** Supports uploading image files, dragging & dropping, or pasting images directly (`Ctrl + V`) to automatically extract and insert equations as LaTeX.

---

## 💻 Getting Started

### 1. Clone the repository
```bash
git clone https://github.com/vitra1841-oss/math-editor.git
cd math-editor
```

### 2. Get an API Key (Gemini or Groq)
To use the AI Assistant, you need a free API Key. You can choose either Google Gemini or Groq:

**Option A: Google Gemini (Recommended for beginners)**
*Easy to obtain, but the free tier has a lower quota and slower response speed.*
1. Go to [Google AI Studio](https://aistudio.google.com/).
2. Log in with your Google account and click **Get API Key**.
3. Create a key and copy it (starts with `AIzaSy...`).

**Option B: Groq (Ultra-fast Llama 4 Vision model)**
*Ultra-fast response times and high free quota, ideal for heavier usage.*
1. Go to [GroqCloud](https://console.groq.com/keys).
2. Log in and create an API Key.
3. Copy the generated key (starts with `gsk_...`). The app will automatically detect this prefix and switch to the Groq API!

### 3. Configure Environment Variables
1. Duplicate `.env.example` and name the new file `.env`:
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
   - *Or simply duplicate and rename `.env.example` to `.env` using File Explorer/Finder.*
2. Open the `.env` file and replace `your_gemini_api_key_here` with your copied API key:
   ```env
   VITE_GEMINI_API_KEY=AIzaSy...
   ```

### 4. Install Dependencies
```bash
npm install
```

### 5. Run the Project
```bash
npm run dev
```
Open your browser and navigate to the address shown in the terminal (usually `http://localhost:5173`).

---

## ⚡ Quick Start for Windows (Alternative)
If you are on Windows, we have included a handy launcher script that handles setup, installation, and startup in one single click:
1. Double-click the **`run.bat`** file in the root folder of the project.
2. It will automatically duplicate the `.env` file (if missing), check and run `npm install` (first-time setup), and boot up the development server!
3. Open `.env` and fill in your `VITE_GEMINI_API_KEY` whenever you are ready.

---

## 💡 How to Use the AI Math Assistant
1. Click the **Import from Image** button in the **Home** tab of the Ribbon toolbar.
2. Drag and drop, upload, or paste (`Ctrl + V`) an image of mathematical formulas into the side panel.
3. The AI will extract the equations and insert them as editable MathQuill formulas at your cursor position.

---

## 📄 License
This project is open-source.
