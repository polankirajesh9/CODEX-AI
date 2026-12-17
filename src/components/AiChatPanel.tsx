import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  Code2,
  Copy,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { LANGUAGE_LIST, SUPPORTED_LANGUAGES, type LanguageId } from '../shared/languages.ts';
import type { AiActionType, AiMessage } from '../shared/types.ts';

interface AiChatPanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeLanguage: LanguageId;
  messages: AiMessage[];
  isLoading: boolean;
  error: string | null;
  onTriggerAction: (
    action: AiActionType,
    options?: { prompt?: string; targetLanguage?: LanguageId },
  ) => Promise<void>;
  onSendChat: (question: string) => Promise<void>;
  onApplyCode: (code: string, language?: LanguageId) => void;
  onClearMessages: () => void;
}

export function AiChatPanel({
  isOpen,
  onClose,
  activeLanguage,
  messages,
  isLoading,
  error,
  onTriggerAction,
  onSendChat,
  onApplyCode,
  onClearMessages,
}: AiChatPanelProps) {
  const [input, setInput] = useState('');
  const [generateMode, setGenerateMode] = useState(false);
  const [targetLang, setTargetLang] = useState<LanguageId>(
    activeLanguage === 'python' ? 'javascript' : 'python',
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (targetLang === activeLanguage) {
      setTargetLang(activeLanguage === 'python' ? 'javascript' : 'python');
    }
  }, [activeLanguage, targetLang]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || isLoading) return;
    setInput('');
    if (generateMode) {
      setGenerateMode(false);
      await onTriggerAction('generate', { prompt: text });
    } else {
      await onSendChat(text);
    }
  }

  function handleCopy(id: string, text: string) {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  }

  return (
    <aside
      aria-label="CODEX AI Coding Assistant"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-md lg:static lg:z-auto lg:w-[390px] xl:w-[420px] shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520] flex flex-col shadow-xl lg:shadow-none"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            CODEX AI Agent
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            · {SUPPORTED_LANGUAGES[activeLanguage].name}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearMessages}
              title="Clear conversation"
              aria-label="Clear conversation"
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI panel"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors lg:hidden"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F17]/60 space-y-2.5">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void onTriggerAction('explain')}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>Explain Code</span>
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => void onTriggerAction('fix')}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>Fix Errors</span>
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => setGenerateMode((prev) => !prev)}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
              generateMode
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Generate Code</span>
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => void onTriggerAction('optimize')}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Optimize Code</span>
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => void onTriggerAction('comments')}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>Add Comments</span>
          </button>

          <div className="flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] overflow-hidden">
            <select
              aria-label="Target language for conversion"
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value as LanguageId)}
              className="flex-1 min-w-0 bg-transparent px-2 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
            >
              {LANGUAGE_LIST.filter((l) => l.id !== activeLanguage).map((l) => (
                <option key={l.id} value={l.id} className="bg-white dark:bg-slate-900">
                  {l.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={isLoading}
              title={`Convert code to ${SUPPORTED_LANGUAGES[targetLang].name}`}
              onClick={() => void onTriggerAction('convert', { targetLanguage: targetLang })}
              className="px-2 py-2 border-l border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && !isLoading && (
          <div className="py-8 text-center space-y-2.5">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Ask anything about your active file
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
              Use the quick actions above to explain code line by line, debug compiler errors, optimize logic, or ask follow-up questions below.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`space-y-2 ${
              msg.role === 'user'
                ? 'ml-6 rounded-lg bg-blue-600 text-white px-3.5 py-2.5 text-xs sm:text-sm'
                : 'rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] p-3.5 text-xs sm:text-[13px] text-slate-800 dark:text-slate-200'
            }`}
          >
            {msg.role === 'user' ? (
              <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
            ) : (
              <div className="prose prose-sm dark:prose-invert max-w-none prose-pre:bg-[#0B0F17] prose-pre:text-slate-100 prose-pre:border prose-pre:border-slate-800 prose-pre:rounded-md prose-pre:p-3 prose-pre:text-xs prose-code:font-mono prose-p:leading-relaxed">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
              </div>
            )}

            {msg.role === 'assistant' && msg.suggestedCode && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onApplyCode(msg.suggestedCode!, msg.suggestedLanguage)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {msg.suggestedLanguage && msg.suggestedLanguage !== activeLanguage
                      ? `Apply as ${SUPPORTED_LANGUAGES[msg.suggestedLanguage].name}`
                      : 'Apply to Editor'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(msg.id, msg.suggestedCode!)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {copiedId === msg.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>CODEX AI is analyzing your code...</span>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Prompt Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520] space-y-2"
      >
        {generateMode && (
          <div className="flex items-center justify-between text-xs text-blue-600 dark:text-blue-400 px-1">
            <span>Generate Code mode active ({SUPPORTED_LANGUAGES[activeLanguage].name})</span>
            <button
              type="button"
              onClick={() => setGenerateMode(false)}
              className="underline"
            >
              Cancel
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSubmit(e);
              }
            }}
            placeholder={
              generateMode
                ? `Describe the ${SUPPORTED_LANGUAGES[activeLanguage].name} program to generate...`
                : 'Ask a question about your code...'
            }
            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            aria-label="Send message"
            className="p-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white transition-colors shrink-0"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </aside>
  );
}
