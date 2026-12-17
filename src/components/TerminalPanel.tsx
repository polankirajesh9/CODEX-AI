import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Sparkles,
  Square,
  Terminal as TerminalIcon,
  Trash2,
} from 'lucide-react';
import type { ExecutionResult } from '../shared/types.ts';

interface TerminalPanelProps {
  stdin: string;
  onChangeStdin: (value: string) => void;
  isRunning: boolean;
  wasStopped: boolean;
  result: ExecutionResult | null;
  error: string | null;
  onClearOutput: () => void;
  onFixWithAi: () => void;
}

export function TerminalPanel({
  stdin,
  onChangeStdin,
  isRunning,
  wasStopped,
  result,
  error,
  onClearOutput,
  onFixWithAi,
}: TerminalPanelProps) {
  const [activeTab, setActiveTab] = useState<'output' | 'stdin'>('output');

  const hasErrorOutput = Boolean(
    error ||
      result?.compileOutput?.trim() ||
      result?.stderr?.trim() ||
      (result && result.statusId > 3),
  );

  function renderStatusBadge() {
    if (isRunning) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          <span>Compiling & Running...</span>
        </span>
      );
    }
    if (wasStopped) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
          <Square className="w-3 h-3 fill-current" aria-hidden="true" />
          <span>Execution Stopped</span>
        </span>
      );
    }
    if (error) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Execution Failed</span>
        </span>
      );
    }
    if (result) {
      const isAccepted = result.statusId === 3;
      return (
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
            isAccepted
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-red-600 dark:text-red-400'
          }`}
        >
          {isAccepted ? (
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{result.status}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <TerminalIcon className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Ready</span>
      </span>
    );
  }

  return (
    <div className="h-56 sm:h-64 shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1420] flex flex-col">
      {/* Terminal Header Bar */}
      <div className="px-3 sm:px-4 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('output')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'output'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Output
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stdin')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'stdin'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Input (stdin){stdin.trim() ? ' •' : ''}
          </button>
        </div>

        <div className="flex items-center gap-4 min-w-0">
          {renderStatusBadge()}

          {result && (result.time || result.memory !== null) && (
            <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {result.time && <span>Time: {result.time}s</span>}
              {result.time && result.memory !== null && <span aria-hidden="true">·</span>}
              {result.memory !== null && (
                <span>
                  Memory:{' '}
                  {result.memory >= 1024
                    ? `${(result.memory / 1024).toFixed(1)} MB`
                    : `${result.memory} KB`}
                </span>
              )}
            </div>
          )}

          {hasErrorOutput && !isRunning && (
            <button
              type="button"
              onClick={onFixWithAi}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>Fix Errors</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClearOutput}
            title="Clear terminal"
            aria-label="Clear terminal"
            className="p-1 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Terminal Body */}
      {activeTab === 'output' ? (
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 font-mono text-xs sm:text-[13px] leading-relaxed space-y-3">
          {isRunning ? (
            <div className="text-slate-500 dark:text-slate-400">
              Submitting code to isolated Judge0 execution sandbox...
            </div>
          ) : error ? (
            <div className="text-red-600 dark:text-red-400 whitespace-pre-wrap break-words">
              {error}
            </div>
          ) : wasStopped && !result ? (
            <div className="text-amber-600 dark:text-amber-400">
              Execution was cancelled before completion.
            </div>
          ) : !result ? (
            <div className="text-slate-500 dark:text-slate-400">
              Click Run (or press Ctrl/Cmd + Enter) to compile and execute your program.
            </div>
          ) : (
            <>
              {result.compileOutput && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                    Compiler Output
                  </div>
                  <pre className="whitespace-pre-wrap break-words text-red-600 dark:text-red-300 bg-red-50/70 dark:bg-red-950/25 border border-red-200 dark:border-red-900/50 rounded-md p-2.5">
                    {result.compileOutput}
                  </pre>
                </div>
              )}

              {result.stdout && (
                <pre className="whitespace-pre-wrap break-words text-slate-900 dark:text-slate-100">
                  {result.stdout}
                </pre>
              )}

              {result.stderr && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                    Standard Error (stderr)
                  </div>
                  <pre className="whitespace-pre-wrap break-words text-red-600 dark:text-red-300 bg-red-50/70 dark:bg-red-950/25 border border-red-200 dark:border-red-900/50 rounded-md p-2.5">
                    {result.stderr}
                  </pre>
                </div>
              )}

              {result.message && !result.compileOutput && !result.stderr && (
                <div className="text-amber-600 dark:text-amber-400 whitespace-pre-wrap">
                  {result.message}
                </div>
              )}

              {!result.stdout && !result.stderr && !result.compileOutput && !result.message && (
                <div className="text-slate-500 dark:text-slate-400">
                  Program finished with exit status: {result.status} (no output printed).
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="flex-1 p-3 sm:p-4 flex flex-col gap-2">
          <label
            htmlFor="codex-stdin-input"
            className="text-xs text-slate-500 dark:text-slate-400"
          >
            Standard Input (stdin) passed to your program when executed:
          </label>
          <textarea
            id="codex-stdin-input"
            value={stdin}
            onChange={(e) => onChangeStdin(e.target.value)}
            placeholder="Enter program input lines here..."
            className="flex-1 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F17] p-2.5 font-mono text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
        </div>
      )}
    </div>
  );
}
