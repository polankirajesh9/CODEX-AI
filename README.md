# CODEX AI — Online Coding Compiler & Gemini AI Studio

CODEX AI is a full-stack online coding IDE with real multi-language compilation via Judge0, an integrated Monaco Code Editor, project and execution history management, user authentication, and a context-aware Google Gemini AI coding assistant.

## Core Capabilities

- **Dashboard**: Quick project launch, recent workspaces, supported language templates (Python, C, C++, Java, JavaScript), and direct AI code generation entry.
- **Monaco Code Editor**: Syntax highlighting, line numbers, auto-indentation, document formatting, multi-file editor tabs, and synced Light/Dark themes.
- **Sandboxed Compiler (Judge0 API)**: Real compilation and execution for Python 3.12.5, C (GCC 14.1.0), C++ (GCC 14.1.0), Java (JDK 17.0.6), and JavaScript (Node.js 22.08) with `stdin`, `stdout`, `stderr`, compile logs, execution time, memory usage, and cancellation support.
- **Gemini AI Coding Agent**: Right-side contextual AI chat panel with one-click **Explain Code**, **Fix Errors**, **Generate Code**, **Optimize Code**, **Add Comments**, and **Convert Language** actions plus one-click editor apply.
- **Project Management & History**: Create, save, rename, delete, and download source files, plus execution history with code snapshot restore.
- **Authentication**: Sign up, login, logout, and user profile management with server-side `scrypt` password hashing and HMAC-signed session tokens.

## Environment Variables

Copy `.env.example` to `.env` and configure:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
JUDGE0_API_URL="https://ce.judge0.com"
JUDGE0_API_KEY=""
JUDGE0_API_HOST=""
SESSION_SECRET=""
```

## Running the Integrated Full-Stack Server (Node.js + Vite)

```bash
npm install
npm run dev
```

The server starts on `http://localhost:3000` serving both the React frontend and `/api/*` backend endpoints.

## Running the Standalone Python FastAPI Backend (Optional)

A Python FastAPI implementation of the backend API is also included in `backend/main.py`:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

## Security Architecture

- User code is **never** executed on the main application server; all code runs inside isolated Judge0 containers with CPU (`5s`), wall-time (`10s`), memory (`128 MB`), and file size limits.
- `GEMINI_API_KEY` and `JUDGE0_API_KEY` remain strictly on the backend and are never exposed to the browser.
- Passwords are salted and hashed with `crypto.scryptSync` and verified with `crypto.timingSafeEqual`.
