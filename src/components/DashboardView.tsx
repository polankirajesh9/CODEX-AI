import { useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Code2,
  Download,
  FolderPlus,
  Pencil,
  Play,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { LANGUAGE_LIST, SUPPORTED_LANGUAGES, type LanguageId } from '../shared/languages.ts';
import type { Project } from '../shared/types.ts';
import { downloadProjectZip, downloadSourceFile } from '../lib/storage.ts';

interface DashboardViewProps {
  projects: Project[];
  onCreateProjectModal: () => void;
  onQuickStartLanguage: (language: LanguageId) => void;
  onOpenProject: (project: Project) => void;
  onRenameProject: (projectId: string, newName: string) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onGenerateWithAi: (prompt: string, language: LanguageId) => Promise<void>;
  aiGenerating: boolean;
}

export function DashboardView({
  projects,
  onCreateProjectModal,
  onQuickStartLanguage,
  onOpenProject,
  onRenameProject,
  onDeleteProject,
  onGenerateWithAi,
  aiGenerating,
}: DashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLanguage, setAiLanguage] = useState<LanguageId>('python');
  const [aiError, setAiError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.files.some((f) => SUPPORTED_LANGUAGES[f.language].name.toLowerCase().includes(q)),
    );
  }, [projects, searchQuery]);

  async function handleAiSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setAiError(null);
    try {
      await onGenerateWithAi(aiPrompt.trim(), aiLanguage);
      setAiPrompt('');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate code.');
    }
  }

  async function submitRename(projectId: string) {
    const trimmed = editingName.trim();
    if (trimmed) {
      await onRenameProject(projectId, trimmed);
    }
    setEditingId(null);
    setEditingName('');
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        {/* Welcome & Quick AI Generator */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="space-y-3">
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                Cloud Compiler & AI Coding Studio
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                Write, compile, and debug multi-language code with Gemini AI
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
                Launch an isolated sandbox for Python, C, C++, Java, or JavaScript with Monaco editing, real-time standard input, and an integrated debugging assistant.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onCreateProjectModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <FolderPlus className="w-4 h-4" aria-hidden="true" />
                <span>Create Project</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  projects.length > 0
                    ? onOpenProject(projects[0])
                    : onQuickStartLanguage('python')
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0"
              >
                <Code2 className="w-4 h-4" aria-hidden="true" />
                <span>Open Editor</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 p-6 sm:p-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <h2>Quick AI Assistant</h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Describe an algorithm or program and open the generated solution directly in the IDE.
              </p>
            </div>

            <form onSubmit={handleAiSubmit} className="mt-4 space-y-3">
              <textarea
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                rows={3}
                placeholder="e.g. Implement binary search on a sorted array with test cases"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
              {aiError && (
                <p className="text-xs text-red-600 dark:text-red-400">{aiError}</p>
              )}
              <div className="flex items-center gap-2.5">
                <select
                  aria-label="Target language for AI generation"
                  value={aiLanguage}
                  onChange={(e) => setAiLanguage(e.target.value as LanguageId)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {LANGUAGE_LIST.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={aiGenerating || !aiPrompt.trim()}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <span>{aiGenerating ? 'Generating...' : 'Generate & Open'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Supported Programming Languages */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Supported Runtimes
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Isolated Judge0 execution containers with preconfigured starter templates
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {LANGUAGE_LIST.map((lang) => (
              <div
                key={lang.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {lang.name}
                    </h3>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      .{lang.extension}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {lang.version}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-1">
                    {lang.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onQuickStartLanguage(lang.id)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Play className="w-3 h-3" aria-hidden="true" />
                  <span>Launch {lang.name}</span>
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Projects */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Recent Projects
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {projects.length} {projects.length === 1 ? 'workspace' : 'workspaces'} saved
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter projects..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 w-52"
                />
              </div>
              <button
                type="button"
                onClick={onCreateProjectModal}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                New Project
              </button>
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="p-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-center space-y-3">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {projects.length === 0
                  ? 'No projects saved yet'
                  : 'No matching projects found'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create a new coding workspace or launch one of the language templates above.
              </p>
              <button
                type="button"
                onClick={onCreateProjectModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors"
              >
                <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Create First Project</span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
              {filteredProjects.map((project) => {
                const activeFile =
                  project.files.find((f) => f.id === project.activeFileId) ?? project.files[0];
                const langInfo = SUPPORTED_LANGUAGES[activeFile?.language ?? 'python'];
                const updatedDate = new Date(project.updatedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });

                return (
                  <div
                    key={project.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      {editingId === project.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void submitRename(project.id);
                          }}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            autoFocus
                            className="px-2.5 py-1 text-sm rounded border border-blue-500 bg-white dark:bg-[#0B0F17] text-slate-900 dark:text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="px-2.5 py-1 text-xs font-medium rounded bg-blue-600 text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-2.5 py-1 text-xs text-slate-500"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenProject(project)}
                          className="text-left text-sm font-semibold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors truncate block max-w-full"
                        >
                          {project.name}
                        </button>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{langInfo.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {project.files.length} {project.files.length === 1 ? 'file' : 'files'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Updated {updatedDate}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenProject(project)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        aria-label={`Rename ${project.name}`}
                        onClick={() => {
                          setEditingId(project.id);
                          setEditingName(project.name);
                        }}
                        className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Download ${activeFile?.name ?? project.name}`}
                        title="Download active file"
                        onClick={() =>
                          activeFile && downloadSourceFile(activeFile.name, activeFile.content)
                        }
                        className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Download ${project.name} as ZIP`}
                        title="Download project ZIP"
                        onClick={() => downloadProjectZip(project)}
                        className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${project.name}`}
                        onClick={() => void onDeleteProject(project.id)}
                        className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
