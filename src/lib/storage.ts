import { SUPPORTED_LANGUAGES, type LanguageId } from '../shared/languages.ts';
import type { HistoryEntry, Project } from '../shared/types.ts';
import { createZipBlob } from './zip.ts';

const GUEST_PROJECTS_KEY = 'codex_ai_guest_projects_v1';
const GUEST_HISTORY_KEY = 'codex_ai_guest_history_v1';
const THEME_KEY = 'codex_ai_theme_v1';

export function createStarterProject(
  name: string,
  language: LanguageId,
  customCode?: string,
  description?: string,
): Project {
  const lang = SUPPORTED_LANGUAGES[language];
  const now = new Date().toISOString();
  const fileId = `file_${crypto.randomUUID()}`;
  return {
    id: `prj_${crypto.randomUUID()}`,
    ownerId: 'guest',
    name: name.trim() || `${lang.name} Workspace`,
    description: description?.trim() || `${lang.name} ${lang.version} project`,
    files: [
      {
        id: fileId,
        name: lang.defaultFileName,
        language,
        content: customCode ?? lang.starterCode,
      },
    ],
    activeFileId: fileId,
    createdAt: now,
    updatedAt: now,
  };
}

export function loadGuestProjects(): Project[] {
  try {
    const raw = localStorage.getItem(GUEST_PROJECTS_KEY);
    if (!raw) {
      const seed = [
        createStarterProject(
          'Fibonacci Sequence',
          'python',
          SUPPORTED_LANGUAGES.python.starterCode,
          'Starter Python 3.12 algorithm workspace',
        ),
        createStarterProject(
          'Vector Accumulator',
          'cpp',
          SUPPORTED_LANGUAGES.cpp.starterCode,
          'Standard C++14 vector calculation template',
        ),
      ];
      localStorage.setItem(GUEST_PROJECTS_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Project[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestProjects(projects: Project[]): void {
  try {
    localStorage.setItem(GUEST_PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadGuestHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(GUEST_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestHistory(history: HistoryEntry[]): void {
  try {
    localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify(history.slice(0, 60)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function persistTheme(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function downloadSourceFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadProjectZip(project: Project): void {
  const blob = createZipBlob(
    project.files.map((f) => ({ name: f.name, content: f.content })),
  );
  const safeBase = project.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'codex-project';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeBase}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
