import { useEffect, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import type * as MonacoType from 'monaco-editor';
import {
  Archive,
  Download,
  FilePlus,
  Moon,
  PanelRight,
  Play,
  Save,
  Sparkles,
  Square,
  Sun,
  Wand2,
  X,
} from 'lucide-react';
import { LANGUAGE_LIST, SUPPORTED_LANGUAGES, type LanguageId } from '../shared/languages.ts';
import type { Project, ProjectFile } from '../shared/types.ts';
import { configureMonaco } from '../lib/monacoSetup.ts';
import { downloadProjectZip, downloadSourceFile } from '../lib/storage.ts';

interface CodeEditorPaneProps {
  project: Project;
  activeFile: ProjectFile;
  theme: 'dark' | 'light';
  isDirty: boolean;
  isSaving: boolean;
  isRunning: boolean;
  isAiOpen: boolean;
  onToggleTheme: () => void;
  onToggleAiPanel: () => void;
  onSelectFile: (fileId: string) => void;
  onAddFile: () => void;
  onCloseFile: (fileId: string) => void;
  onRenameFile: (fileId: string, newName: string) => void;
  onRenameProject: (newName: string) => void;
  onChangeCode: (newCode: string) => void;
  onChangeLanguage: (language: LanguageId) => void;
  onSaveProject: () => void;
  onRunCode: () => void;
  onStopCode: () => void;
}

export function CodeEditorPane({
  project,
  activeFile,
  theme,
  isDirty,
  isSaving,
  isRunning,
  isAiOpen,
  onToggleTheme,
  onToggleAiPanel,
  onSelectFile,
  onAddFile,
  onCloseFile,
  onRenameFile,
  onRenameProject,
  onChangeCode,
  onChangeLanguage,
  onSaveProject,
  onRunCode,
  onStopCode,
}: CodeEditorPaneProps) {
  configureMonaco();

  const editorRef = useRef<MonacoType.editor.IStandaloneCodeEditor | null>(null);
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editingTabName, setEditingTabName] = useState('');
  const [editingProjectName, setEditingProjectName] = useState(false);
  const [projectNameDraft, setProjectNameDraft] = useState(project.name);

  useEffect(() => {
    setProjectNameDraft(project.name);
  }, [project.name]);

  const handleEditorMount: OnMount = (editor, monacoInstance) => {
    editorRef.current = editor;
    editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.Enter, () => {
      onRunCode();
    });
    editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.KeyS, () => {
      onSaveProject();
    });
  };

  function handleFormatCode() {
    const editor = editorRef.current;
    if (!editor) return;
    const action = editor.getAction('editor.action.formatDocument');
    if (action) {
      void action.run();
    } else {
      // Fallback clean trailing whitespace & consistent newlines for languages without built-in Monaco formatter
      const formatted = activeFile.content
        .split('\n')
        .map((line) => line.replace(/[ \t]+$/g, ''))
        .join('\n')
        .replace(/\n{3,}/g, '\n\n');
      onChangeCode(formatted);
    }
  }

  const langInfo = SUPPORTED_LANGUAGES[activeFile.language];

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-white dark:bg-[#0B0F17]">
      {/* Workspace Toolbar */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {editingProjectName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (projectNameDraft.trim()) {
                  onRenameProject(projectNameDraft.trim());
                }
                setEditingProjectName(false);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={projectNameDraft}
                onChange={(e) => setProjectNameDraft(e.target.value)}
                onBlur={() => {
                  if (projectNameDraft.trim()) {
                    onRenameProject(projectNameDraft.trim());
                  }
                  setEditingProjectName(false);
                }}
                autoFocus
                className="px-2 py-1 text-xs font-semibold rounded border border-blue-500 bg-white dark:bg-[#0B0F17] text-slate-900 dark:text-white focus:outline-none w-44"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditingProjectName(true)}
              title="Click to rename project"
              className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 truncate max-w-[180px] transition-colors"
            >
              {project.name}
            </button>
          )}

          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            /
          </span>

          <select
            aria-label="Programming language"
            value={activeFile.language}
            onChange={(e) => onChangeLanguage(e.target.value as LanguageId)}
            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F17] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {LANGUAGE_LIST.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.name} ({lang.version})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleFormatCode}
            title="Format code"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Format</span>
          </button>

          <button
            type="button"
            onClick={() => downloadSourceFile(activeFile.name, activeFile.content)}
            title="Download active source file"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Download</span>
          </button>

          <button
            type="button"
            onClick={() => downloadProjectZip(project)}
            title="Download entire project as ZIP"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Archive className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">ZIP</span>
          </button>

          <button
            type="button"
            onClick={onSaveProject}
            disabled={isSaving}
            title="Save project (Ctrl/Cmd+S)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isSaving ? 'Saving...' : isDirty ? 'Save*' : 'Saved'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          {isRunning ? (
            <button
              type="button"
              onClick={onStopCode}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-red-600 hover:bg-red-500 text-white transition-colors whitespace-nowrap"
            >
              <Square className="w-3 h-3 fill-current" aria-hidden="true" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRunCode}
              title="Compile & Run (Ctrl/Cmd+Enter)"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Run</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleAiPanel}
            aria-pressed={isAiOpen}
            title="Toggle AI Assistant"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
              isAiOpen
                ? 'border-blue-500/50 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">AI Agent</span>
            <PanelRight className="w-3.5 h-3.5 md:hidden" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Multi-file Tabs */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#0D131F] px-2 flex items-center gap-1 overflow-x-auto">
        {project.files.map((file) => {
          const isActive = file.id === activeFile.id;
          return (
            <div
              key={file.id}
              className={`group flex items-center gap-1.5 px-3 py-2 text-xs font-mono border-b-2 transition-colors shrink-0 ${
                isActive
                  ? 'border-blue-600 bg-white dark:bg-[#0B0F17] text-slate-900 dark:text-white font-medium'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {editingTabId === file.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (editingTabName.trim()) {
                      onRenameFile(file.id, editingTabName.trim());
                    }
                    setEditingTabId(null);
                  }}
                >
                  <input
                    type="text"
                    value={editingTabName}
                    onChange={(e) => setEditingTabName(e.target.value)}
                    onBlur={() => {
                      if (editingTabName.trim()) {
                        onRenameFile(file.id, editingTabName.trim());
                      }
                      setEditingTabId(null);
                    }}
                    autoFocus
                    className="w-28 px-1 py-0.5 text-xs font-mono rounded border border-blue-500 bg-white dark:bg-[#0B0F17] text-slate-900 dark:text-white focus:outline-none"
                  />
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectFile(file.id)}
                  onDoubleClick={() => {
                    setEditingTabId(file.id);
                    setEditingTabName(file.name);
                  }}
                  title="Click to switch, double-click to rename"
                  className="whitespace-nowrap"
                >
                  {file.name}
                </button>
              )}

              {project.files.length > 1 && (
                <button
                  type="button"
                  aria-label={`Close ${file.name}`}
                  onClick={() => onCloseFile(file.id)}
                  className="p-0.5 rounded opacity-60 hover:opacity-100 hover:bg-slate-200 dark:hover:bg-slate-800 transition-opacity"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={onAddFile}
          title="New file tab"
          className="inline-flex items-center gap-1 px-2.5 py-2 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors shrink-0 whitespace-nowrap"
        >
          <FilePlus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New File</span>
        </button>
      </div>

      {/* Monaco Editor Surface */}
      <div className="flex-1 min-h-[260px] relative">
        <Editor
          height="100%"
          language={langInfo.monacoLanguage}
          value={activeFile.content}
          theme={theme === 'dark' ? 'vs-dark' : 'vs'}
          onChange={(val) => onChangeCode(val ?? '')}
          onMount={handleEditorMount}
          options={{
            fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 13.5,
            lineHeight: 22,
            lineNumbers: 'on',
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            autoIndent: 'full',
            formatOnPaste: true,
            tabSize: activeFile.language === 'javascript' ? 2 : 4,
            insertSpaces: true,
            wordWrap: 'on',
            padding: { top: 12, bottom: 12 },
            smoothScrolling: true,
            cursorSmoothCaretAnimation: 'on',
          }}
        />
      </div>
    </div>
  );
}
