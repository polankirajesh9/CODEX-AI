import { Download, Lock, Server, ShieldCheck, Terminal } from 'lucide-react';

export function SetupDocsView() {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Architecture, Security & Backend Reference
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              CODEX AI separates browser editing from isolated sandbox execution and server-side Gemini AI calls.
            </p>
          </div>
          <a
            href="/api/source-zip"
            download="codex-ai.zip"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download Full Source (.zip)</span>
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <h2>Isolated Sandbox Execution</h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              User code is never executed on the application server. Submissions are encoded and routed to Judge0 isolated containers with 5s CPU limits, 10s wall limits, and 128 MB memory caps.
            </p>
          </div>

          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <h2>Server-Side Secrets & Auth</h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Gemini and Judge0 API credentials remain strictly on the backend. User passwords are salted and hashed with scrypt, and sessions use HMAC-SHA256 signed tokens.
            </p>
          </div>
        </div>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Server className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <h2>Backend API Endpoints</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-4">Method</th>
                  <th className="py-2 pr-4">Endpoint</th>
                  <th className="py-2">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono">
                <tr>
                  <td className="py-2.5 pr-4 text-emerald-600 dark:text-emerald-400">POST</td>
                  <td className="py-2.5 pr-4 text-slate-900 dark:text-slate-100">/api/execute</td>
                  <td className="py-2.5 font-sans text-slate-600 dark:text-slate-400">
                    Compile and run Python, C, C++, Java, or JS via Judge0
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-emerald-600 dark:text-emerald-400">POST</td>
                  <td className="py-2.5 pr-4 text-slate-900 dark:text-slate-100">/api/ai/action</td>
                  <td className="py-2.5 font-sans text-slate-600 dark:text-slate-400">
                    Explain, Fix Errors, Generate, Optimize, Add Comments, Convert
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-emerald-600 dark:text-emerald-400">POST</td>
                  <td className="py-2.5 pr-4 text-slate-900 dark:text-slate-100">/api/ai/chat</td>
                  <td className="py-2.5 font-sans text-slate-600 dark:text-slate-400">
                    Contextual Gemini AI programming conversation
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-blue-600 dark:text-blue-400">GET/POST</td>
                  <td className="py-2.5 pr-4 text-slate-900 dark:text-slate-100">/api/projects</td>
                  <td className="py-2.5 font-sans text-slate-600 dark:text-slate-400">
                    Create, save, list, rename, and delete user projects
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-emerald-600 dark:text-emerald-400">POST</td>
                  <td className="py-2.5 pr-4 text-slate-900 dark:text-slate-100">/api/auth/*</td>
                  <td className="py-2.5 font-sans text-slate-600 dark:text-slate-400">
                    Sign up, login, logout, and profile updates
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Terminal className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <h2>Environment Variables (.env.example) & FastAPI Option</h2>
          </div>
          <pre className="rounded-lg bg-slate-950 text-slate-100 p-4 font-mono text-xs overflow-x-auto leading-relaxed">
{`GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
JUDGE0_API_URL="https://ce.judge0.com"
JUDGE0_API_KEY=""
JUDGE0_API_HOST=""
SESSION_SECRET=""

# Optional standalone Python FastAPI backend (backend/main.py):
# uvicorn main:app --host 0.0.0.0 --port 8000 --reload`}
          </pre>
        </section>
      </div>
    </div>
  );
}
