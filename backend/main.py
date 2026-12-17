"""
CODEX AI - FastAPI Reference Backend
------------------------------------
Standalone Python FastAPI service implementing the CODEX AI endpoints:
- Sandboxed code execution via Judge0 API
- Google Gemini AI coding assistant (generation, debugging, explanation, optimization)
- Project management & authentication endpoints
"""

import base64
import os
from typing import Any, Literal, Optional

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from pydantic import BaseModel, Field

app = FastAPI(title="CODEX AI API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("APP_URL", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

LANGUAGE_MAP: dict[str, dict[str, Any]] = {
    "python": {"judge0_id": 100, "name": "Python 3.12.5"},
    "c": {"judge0_id": 103, "name": "C (GCC 14.1.0)"},
    "cpp": {"judge0_id": 105, "name": "C++ (GCC 14.1.0)"},
    "java": {"judge0_id": 91, "name": "Java (JDK 17.0.6)"},
    "javascript": {"judge0_id": 102, "name": "JavaScript (Node.js 22.08)"},
}

JUDGE0_URL = os.getenv("JUDGE0_API_URL", "https://ce.judge0.com").rstrip("/")
JUDGE0_KEY = os.getenv("JUDGE0_API_KEY", "").strip()
JUDGE0_HOST = os.getenv("JUDGE0_API_HOST", "").strip()


class ExecuteRequest(BaseModel):
    language: Literal["python", "c", "cpp", "java", "javascript"]
    sourceCode: str = Field(..., min_length=1, max_length=100_000)
    stdin: str = Field(default="", max_length=50_000)


class AiActionRequest(BaseModel):
    action: Literal["explain", "fix", "generate", "optimize", "comments", "convert"]
    language: Literal["python", "c", "cpp", "java", "javascript"]
    code: str = Field(default="", max_length=50_000)
    prompt: Optional[str] = Field(default=None, max_length=4000)
    targetLanguage: Optional[Literal["python", "c", "cpp", "java", "javascript"]] = None
    compilerOutput: Optional[str] = Field(default=None, max_length=6000)


class AiChatRequest(BaseModel):
    language: Literal["python", "c", "cpp", "java", "javascript"]
    code: str = Field(default="", max_length=50_000)
    compilerOutput: Optional[str] = None
    question: str = Field(..., min_length=1, max_length=4000)


def _judge0_headers() -> dict[str, str]:
    headers = {"Content-Type": "application/json"}
    if JUDGE0_KEY:
        if JUDGE0_HOST:
            headers["X-RapidAPI-Key"] = JUDGE0_KEY
            headers["X-RapidAPI-Host"] = JUDGE0_HOST
        else:
            headers["X-Auth-Token"] = JUDGE0_KEY
    return headers


def _b64_encode(value: str) -> str:
    return base64.b64encode(value.encode("utf-8")).decode("ascii")


def _b64_decode(value: Optional[str]) -> str:
    if not value:
        return ""
    return base64.b64decode(value).decode("utf-8", errors="replace")


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "CODEX AI FastAPI"}


@app.post("/api/execute")
async def execute_code(payload: ExecuteRequest):
    lang = LANGUAGE_MAP[payload.language]
    async with httpx.AsyncClient(timeout=20.0) as client:
        res = await client.post(
            f"{JUDGE0_URL}/submissions?base64_encoded=true&wait=true",
            headers=_judge0_headers(),
            json={
                "language_id": lang["judge0_id"],
                "source_code": _b64_encode(payload.sourceCode),
                "stdin": _b64_encode(payload.stdin),
                "cpu_time_limit": 5,
                "wall_time_limit": 10,
                "memory_limit": 128000,
                "max_file_size": 1024,
            },
        )
        if res.status_code >= 400:
            raise HTTPException(status_code=502, detail=f"Judge0 error: {res.text}")
        data = res.json()
        return {
            "statusId": data.get("status", {}).get("id", 0),
            "status": data.get("status", {}).get("description", "Completed"),
            "stdout": _b64_decode(data.get("stdout")),
            "stderr": _b64_decode(data.get("stderr")),
            "compileOutput": _b64_decode(data.get("compile_output")),
            "message": _b64_decode(data.get("message")),
            "time": data.get("time"),
            "memory": data.get("memory"),
            "language": payload.language,
        }


@app.post("/api/ai/action")
async def ai_action(payload: AiActionRequest):
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY is not configured")

    client = genai.Client(api_key=api_key)
    prompt = f"Action: {payload.action}\nLanguage: {payload.language}\n"
    if payload.prompt:
        prompt += f"Instruction: {payload.prompt}\n"
    if payload.compilerOutput:
        prompt += f"Compiler Output:\n{payload.compilerOutput}\n"
    if payload.code:
        prompt += f"Code:\n```{payload.language}\n{payload.code}\n```"

    response = client.models.generate_content(
        model="gemini-4-hydrogen",
        contents=prompt,
    )
    return {"reply": response.text or ""}


@app.post("/api/ai/chat")
async def ai_chat(payload: AiChatRequest):
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY is not configured")

    client = genai.Client(api_key=api_key)
    prompt = (
        f"Language: {payload.language}\n"
        f"Code:\n```{payload.language}\n{payload.code}\n```\n"
        f"Compiler Output:\n{payload.compilerOutput or 'None'}\n\n"
        f"Question: {payload.question}"
    )
    response = client.models.generate_content(
        model="gemini-4-hydrogen",
        contents=prompt,
    )
    return {"reply": response.text or ""}
