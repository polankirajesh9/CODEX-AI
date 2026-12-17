import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SUPPORTED_LANGUAGES, type LanguageId } from './shared/languages.ts';
import type {
  AiActionType,
  AiMessage,
  ExecutionResult,
  HistoryEntry,
  Project,
  ProjectFile,
  UserProfile,
} from './shared/types.ts';
import {
  clearHistoryRemote,
  deleteProjectRemote,
  executeCode,
  fetchHistory,
  fetchProjects,
  getCurrentUser,
  logout,
  renameProjectRemote,
  runAiAction,
  runAiChat,
  saveProjectRemote,
} from './lib/api.ts';
import {
  createStarterProject,
  loadGuestHistory,
  loadGuestProjects,
  loadSavedTheme,
  persistTheme,
  saveGuestHistory,
  saveGuestProjects,
} from './lib/storage.ts';
import { TopBar, type AppView } from './components/TopBar.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { CodeEditorPane } from './components/CodeEditorPane.tsx';
import { TerminalPanel } from './components/TerminalPanel.tsx';
import { AiChatPanel } from './components/AiChatPanel.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { SetupDocsView } from './components/SetupDocsView.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { ProfileModal } from './components/ProfileModal.tsx';
import { NewProjectModal } from './components/NewProjectModal.tsx';

function inferLanguageFromFilename(filename: string): LanguageId | null {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.cpp') || lower.endsWith('.cc') || lower.endsWith('.cxx')) return 'cpp';
  if (lower.endsWith('.c')) return 'c';
  if (lower.endsWith('.java')) return 'java';
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) return 'javascript';
  return null;
}

function replaceFileExtension(filename: string, newExt: string): string {
  const dot = filename.lastIndexOf('.');
  if (dot > 0) {
    return `${filename.slice(0, dot)}.${newExt}`;
  }
  return `${filename}.${newExt}`;
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadSavedTheme());
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [user, setUser] = useState<UserProfile | null>(null);

  const [projects, setProjects] = useState<Project[]>(() => loadGuestProjects());
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const initial = loadGuestProjects();
    return initial[0]?.id ?? '';
  });
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadGuestHistory());

  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Compiler & Terminal state
  const [stdin, setStdin] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [wasStopped, setWasStopped] = useState(false);
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);
  const [execError, setExecError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // AI Panel state
  const [isAiOpen, setIsAiOpen] = useState(true);
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [dashboardAiGenerating, setDashboardAiGenerating] = useState(false);

  // Modals
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [newProjectModalOpen, setNewProjectModalOpen] = useState(false);

  // Sync theme with <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    persistTheme(theme);
  }, [theme]);

  const loadRemoteUserData = useCallback(async () => {
    try {
      const [remoteProjects, remoteHistory] = await Promise.all([
        fetchProjects(),
        fetchHistory(),
      ]);
      if (remoteProjects.length > 0) {
        setProjects(remoteProjects);
        setActiveProjectId(remoteProjects[0].id);
      } else {
        const starter = createStarterProject(
          'Python Starter',
          'python',
          SUPPORTED_LANGUAGES.python.starterCode,
          'Starter Python workspace',
        );
        const saved = await saveProjectRemote(starter);
        setProjects([saved]);
        setActiveProjectId(saved.id);
      }
      setHistory(remoteHistory);
      setIsDirty(false);
    } catch {
      // Keep local view if fetch fails
    }
  }, []);

  // Boot auth check
  useEffect(() => {
    let mounted = true;
    getCurrentUser()
      .then((currentUser) => {
        if (!mounted || !currentUser) return;
        setUser(currentUser);
        void loadRemoteUserData();
      })
      .catch(() => {
        // Guest mode fallback
      });
    return () => {
      mounted = false;
    };
  }, [loadRemoteUserData]);

  // Keep guest storage synchronized when unauthenticated
  useEffect(() => {
    if (!user) {
      saveGuestProjects(projects);
    }
  }, [projects, user]);

  useEffect(() => {
    if (!user) {
      saveGuestHistory(history);
    }
  }, [history, user]);

  const activeProject = useMemo(() => {
    return projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;
  }, [projects, activeProjectId]);

  const activeFile = useMemo<ProjectFile | null>(() => {
    if (!activeProject) return null;
    return (
      activeProject.files.find((f) => f.id === activeProject.activeFileId) ??
      activeProject.files[0] ??
      null
    );
  }, [activeProject]);

  function updateProjectInState(updated: Project, markDirty = true) {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (markDirty) setIsDirty(true);
  }

  async function persistProject(project: Project): Promise<Project> {
    if (user) {
      const saved = await saveProjectRemote(project);
      setProjects((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
      });
      return saved;
    }
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === project.id);
      return exists ? prev.map((p) => (p.id === project.id ? project : p)) : [project, ...prev];
    });
    return project;
  }

  async function handleSaveActiveProject() {
    if (!activeProject) return;
    setIsSaving(true);
    try {
      await persistProject({ ...activeProject, updatedAt: new Date().toISOString() });
      setIsDirty(false);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCreateProject(
    name: string,
    language: LanguageId,
    description: string,
    customCode?: string,
  ) {
    const created = createStarterProject(name, language, customCode, description);
    if (user) {
      created.ownerId = user.id;
    }
    const saved = await persistProject(created);
    setActiveProjectId(saved.id);
    setIsDirty(false);
    setExecResult(null);
    setExecError(null);
    setWasStopped(false);
    setActiveView('editor');
  }

  function handleQuickStartLanguage(language: LanguageId) {
    const lang = SUPPORTED_LANGUAGES[language];
    void handleCreateProject(
      `${lang.name} Scratchpad`,
      language,
      `${lang.name} ${lang.version} workspace`,
    );
  }

  async function handleRenameProject(projectId: string, newName: string) {
    if (user) {
      const updated = await renameProjectRemote(projectId, newName);
      setProjects((prev) => prev.map((p) => (p.id === projectId ? updated : p)));
    } else {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, name: newName, updatedAt: new Date().toISOString() } : p,
        ),
      );
    }
  }

  async function handleDeleteProject(projectId: string) {
    if (user) {
      await deleteProjectRemote(projectId);
    }
    setProjects((prev) => {
      const remaining = prev.filter((p) => p.id !== projectId);
      if (activeProjectId === projectId) {
        setActiveProjectId(remaining[0]?.id ?? '');
      }
      return remaining;
    });
  }

  function handleOpenProject(project: Project) {
    setActiveProjectId(project.id);
    setExecResult(null);
    setExecError(null);
    setWasStopped(false);
    setIsDirty(false);
    setActiveView('editor');
  }

  function handleSelectFile(fileId: string) {
    if (!activeProject) return;
    updateProjectInState({ ...activeProject, activeFileId: fileId }, false);
  }

  function handleAddFile() {
    if (!activeProject || !activeFile) return;
    const lang = SUPPORTED_LANGUAGES[activeFile.language];
    const nextIndex = activeProject.files.length + 1;
    const newFile: ProjectFile = {
      id: `file_${crypto.randomUUID()}`,
      name: `module_${nextIndex}.${lang.extension}`,
      language: activeFile.language,
      content: lang.starterCode,
    };
    updateProjectInState({
      ...activeProject,
      files: [...activeProject.files, newFile],
      activeFileId: newFile.id,
      updatedAt: new Date().toISOString(),
    });
  }

  function handleCloseFile(fileId: string) {
    if (!activeProject || activeProject.files.length <= 1) return;
    const remaining = activeProject.files.filter((f) => f.id !== fileId);
    const nextActiveId =
      activeProject.activeFileId === fileId ? remaining[0].id : activeProject.activeFileId;
    updateProjectInState({
      ...activeProject,
      files: remaining,
      activeFileId: nextActiveId,
      updatedAt: new Date().toISOString(),
    });
  }

  function handleRenameFile(fileId: string, newName: string) {
    if (!activeProject) return;
    const inferredLang = inferLanguageFromFilename(newName);
    updateProjectInState({
      ...activeProject,
      files: activeProject.files.map((f) =>
        f.id === fileId
          ? {
              ...f,
              name: newName,
              language: inferredLang ?? f.language,
            }
          : f,
      ),
      updatedAt: new Date().toISOString(),
    });
  }

  function handleChangeCode(newCode: string) {
    if (!activeProject || !activeFile) return;
    updateProjectInState({
      ...activeProject,
      files: activeProject.files.map((f) =>
        f.id === activeFile.id ? { ...f, content: newCode } : f,
      ),
      updatedAt: new Date().toISOString(),
    });
  }

  function handleChangeLanguage(language: LanguageId) {
    if (!activeProject || !activeFile) return;
    const prevLang = SUPPORTED_LANGUAGES[activeFile.language];
    const nextLang = SUPPORTED_LANGUAGES[language];
    const shouldSwapTemplate =
      !activeFile.content.trim() ||
      activeFile.content.trim() === prevLang.starterCode.trim();

    updateProjectInState({
      ...activeProject,
      files: activeProject.files.map((f) =>
        f.id === activeFile.id
          ? {
              ...f,
              language,
              name: replaceFileExtension(f.name, nextLang.extension),
              content: shouldSwapTemplate ? nextLang.starterCode : f.content,
            }
          : f,
      ),
      updatedAt: new Date().toISOString(),
    });
  }

  async function handleRunCode() {
    if (!activeProject || !activeFile) return;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsRunning(true);
    setWasStopped(false);
    setExecError(null);

    try {
      const result = await executeCode(
        {
          language: activeFile.language,
          sourceCode: activeFile.content,
          stdin,
          projectId: activeProject.id,
          projectName: activeProject.name,
          fileName: activeFile.name,
        },
        controller.signal,
      );
      setExecResult(result);

      if (user) {
        const refreshed = await fetchHistory().catch(() => null);
        if (refreshed) setHistory(refreshed);
      } else {
        const localEntry: HistoryEntry = {
          id: `hist_${crypto.randomUUID()}`,
          ownerId: 'guest',
          projectId: activeProject.id,
          projectName: activeProject.name,
          fileName: activeFile.name,
          language: activeFile.language,
          code: activeFile.content,
          stdin,
          status: result.status,
          stdout: result.stdout,
          stderr: result.stderr,
          compileOutput: result.compileOutput,
          time: result.time,
          memory: result.memory,
          createdAt: new Date().toISOString(),
        };
        setHistory((prev) => [localEntry, ...prev].slice(0, 60));
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setWasStopped(true);
      } else if (err instanceof Error && err.name === 'AbortError') {
        setWasStopped(true);
      } else {
        setExecError(err instanceof Error ? err.message : 'Execution failed.');
      }
    } finally {
      setIsRunning(false);
      abortControllerRef.current = null;
    }
  }

  function handleStopCode() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsRunning(false);
    setWasStopped(true);
  }

  function buildCompilerContext(): string {
    const parts: string[] = [];
    if (execError) parts.push(`Execution Error: ${execError}`);
    if (execResult?.compileOutput) parts.push(`Compile Output:\n${execResult.compileOutput}`);
    if (execResult?.stderr) parts.push(`Stderr:\n${execResult.stderr}`);
    if (execResult?.stdout) parts.push(`Stdout:\n${execResult.stdout}`);
    return parts.join('\n\n');
  }

  async function handleAiAction(
    action: AiActionType,
    options?: { prompt?: string; targetLanguage?: LanguageId },
  ) {
    if (!activeFile) return;
    setIsAiOpen(true);
    setAiLoading(true);
    setAiError(null);

    const actionLabels: Record<AiActionType, string> = {
      explain: 'Explain the current code line by line.',
      fix: 'Find and fix syntax, runtime, or logical errors in this code.',
      generate: options?.prompt ? `Generate code: ${options.prompt}` : 'Generate code.',
      optimize: 'Optimize this code for readability and performance.',
      comments: 'Add helpful docstrings and inline comments to this code.',
      convert: `Convert this code to ${
        options?.targetLanguage
          ? SUPPORTED_LANGUAGES[options.targetLanguage].name
          : 'the selected language'
      }.`,
    };

    const userMsg: AiMessage = {
      id: `msg_${crypto.randomUUID()}`,
      role: 'user',
      content: actionLabels[action],
      action,
      createdAt: new Date().toISOString(),
    };
    setAiMessages((prev) => [...prev, userMsg]);

    try {
      const response = await runAiAction({
        action,
        language: activeFile.language,
        code: activeFile.content,
        prompt: options?.prompt,
        targetLanguage: options?.targetLanguage,
        compilerOutput: buildCompilerContext(),
      });

      const assistantMsg: AiMessage = {
        id: `msg_${crypto.randomUUID()}`,
        role: 'assistant',
        content: response.reply,
        suggestedCode: response.suggestedCode,
        suggestedLanguage: response.suggestedLanguage,
        action,
        createdAt: new Date().toISOString(),
      };
      setAiMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI request failed.');
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSendAiChat(question: string) {
    if (!activeFile) return;
    setAiLoading(true);
    setAiError(null);

    const userMsg: AiMessage = {
      id: `msg_${crypto.randomUUID()}`,
      role: 'user',
      content: question,
      action: 'chat',
      createdAt: new Date().toISOString(),
    };
    const priorMessages = aiMessages.map((m) => ({ role: m.role, content: m.content }));
    setAiMessages((prev) => [...prev, userMsg]);

    try {
      const response = await runAiChat({
        language: activeFile.language,
        code: activeFile.content,
        compilerOutput: buildCompilerContext(),
        messages: priorMessages,
        question,
      });

      const assistantMsg: AiMessage = {
        id: `msg_${crypto.randomUUID()}`,
        role: 'assistant',
        content: response.reply,
        suggestedCode: response.suggestedCode,
        suggestedLanguage: response.suggestedLanguage,
        action: 'chat',
        createdAt: new Date().toISOString(),
      };
      setAiMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI chat failed.');
    } finally {
      setAiLoading(false);
    }
  }

  function handleApplyAiCode(code: string, targetLanguage?: LanguageId) {
    if (!activeProject || !activeFile) return;
    const nextLangId = targetLanguage ?? activeFile.language;
    const nextLang = SUPPORTED_LANGUAGES[nextLangId];
    updateProjectInState({
      ...activeProject,
      files: activeProject.files.map((f) =>
        f.id === activeFile.id
          ? {
              ...f,
              language: nextLangId,
              name:
                targetLanguage && targetLanguage !== activeFile.language
                  ? replaceFileExtension(f.name, nextLang.extension)
                  : f.name,
              content: code,
            }
          : f,
      ),
      updatedAt: new Date().toISOString(),
    });
  }

  async function handleDashboardGenerate(prompt: string, language: LanguageId) {
    setDashboardAiGenerating(true);
    try {
      const response = await runAiAction({
        action: 'generate',
        language,
        code: '',
        prompt,
      });
      const generatedCode =
        response.suggestedCode ?? SUPPORTED_LANGUAGES[language].starterCode;
      const shortTitle =
        prompt.length > 36 ? `${prompt.slice(0, 36).trim()}...` : prompt;

      await handleCreateProject(
        shortTitle,
        language,
        `Generated by CODEX AI: ${prompt}`,
        generatedCode,
      );

      setAiMessages([
        {
          id: `msg_${crypto.randomUUID()}`,
          role: 'user',
          content: `Generate code: ${prompt}`,
          action: 'generate',
          createdAt: new Date().toISOString(),
        },
        {
          id: `msg_${crypto.randomUUID()}`,
          role: 'assistant',
          content: response.reply,
          suggestedCode: response.suggestedCode,
          suggestedLanguage: response.suggestedLanguage,
          action: 'generate',
          createdAt: new Date().toISOString(),
        },
      ]);
      setIsAiOpen(true);
    } finally {
      setDashboardAiGenerating(false);
    }
  }

  function handleRestoreSnapshot(entry: HistoryEntry) {
    void handleCreateProject(
      `${entry.projectName} (Restored)`,
      entry.language,
      `Restored from run at ${new Date(entry.createdAt).toLocaleString()}`,
      entry.code,
    );
    setStdin(entry.stdin);
  }

  async function handleClearHistory() {
    if (user) {
      await clearHistoryRemote();
    }
    setHistory([]);
  }

  async function handleLogout() {
    await logout();
    setUser(null);
    const guestProjects = loadGuestProjects();
    setProjects(guestProjects);
    setActiveProjectId(guestProjects[0]?.id ?? '');
    setHistory(loadGuestHistory());
    setProfileModalOpen(false);
  }

  return (
    <div className="h-screen flex flex-col bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 overflow-hidden">
      <TopBar
        activeView={activeView}
        onNavigate={(view) => {
          if (view === 'editor' && !activeProject) {
            handleQuickStartLanguage('python');
            return;
          }
          setActiveView(view);
        }}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenProfile={() => setProfileModalOpen(true)}
      />

      {activeView === 'dashboard' && (
        <DashboardView
          projects={projects}
          onCreateProjectModal={() => setNewProjectModalOpen(true)}
          onQuickStartLanguage={handleQuickStartLanguage}
          onOpenProject={handleOpenProject}
          onRenameProject={handleRenameProject}
          onDeleteProject={handleDeleteProject}
          onGenerateWithAi={handleDashboardGenerate}
          aiGenerating={dashboardAiGenerating}
        />
      )}

      {activeView === 'editor' && activeProject && activeFile && (
        <main className="flex-1 min-h-0 flex overflow-hidden">
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            <CodeEditorPane
              project={activeProject}
              activeFile={activeFile}
              theme={theme}
              isDirty={isDirty}
              isSaving={isSaving}
              isRunning={isRunning}
              isAiOpen={isAiOpen}
              onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              onToggleAiPanel={() => setIsAiOpen((prev) => !prev)}
              onSelectFile={handleSelectFile}
              onAddFile={handleAddFile}
              onCloseFile={handleCloseFile}
              onRenameFile={handleRenameFile}
              onRenameProject={(newName) => void handleRenameProject(activeProject.id, newName)}
              onChangeCode={handleChangeCode}
              onChangeLanguage={handleChangeLanguage}
              onSaveProject={() => void handleSaveActiveProject()}
              onRunCode={() => void handleRunCode()}
              onStopCode={handleStopCode}
            />

            <TerminalPanel
              stdin={stdin}
              onChangeStdin={setStdin}
              isRunning={isRunning}
              wasStopped={wasStopped}
              result={execResult}
              error={execError}
              onClearOutput={() => {
                setExecResult(null);
                setExecError(null);
                setWasStopped(false);
              }}
              onFixWithAi={() => void handleAiAction('fix')}
            />
          </div>

          <AiChatPanel
            isOpen={isAiOpen}
            onClose={() => setIsAiOpen(false)}
            activeLanguage={activeFile.language}
            messages={aiMessages}
            isLoading={aiLoading}
            error={aiError}
            onTriggerAction={handleAiAction}
            onSendChat={handleSendAiChat}
            onApplyCode={handleApplyAiCode}
            onClearMessages={() => {
              setAiMessages([]);
              setAiError(null);
            }}
          />
        </main>
      )}

      {activeView === 'history' && (
        <HistoryView
          history={history}
          onRestoreSnapshot={handleRestoreSnapshot}
          onClearHistory={handleClearHistory}
        />
      )}

      {activeView === 'docs' && <SetupDocsView />}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          void loadRemoteUserData();
        }}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        user={user}
        projectCount={projects.length}
        historyCount={history.length}
        onClose={() => setProfileModalOpen(false)}
        onUpdateUser={(updated) => setUser(updated)}
        onLogout={handleLogout}
      />

      <NewProjectModal
        isOpen={newProjectModalOpen}
        onClose={() => setNewProjectModalOpen(false)}
        onCreate={(name, lang, desc) => handleCreateProject(name, lang, desc)}
      />
    </div>
  );
}
