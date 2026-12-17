import type { LanguageId } from '../shared/languages.ts';
import type {
  AiActionType,
  ExecutionResult,
  HistoryEntry,
  Project,
  UserProfile,
} from '../shared/types.ts';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'codex-ai');
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  const data = await apiFetch<{ user: UserProfile | null }>('/api/auth/me');
  return data.user;
}

export async function signUp(
  name: string,
  email: string,
  password: string,
): Promise<UserProfile> {
  const data = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
  setAuthToken(data.token);
  return data.user;
}

export async function login(email: string, password: string): Promise<UserProfile> {
  const data = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(data.token);
  return data.user;
}

export async function logout(): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  setAuthToken(null);
}

export async function updateProfile(name: string): Promise<UserProfile> {
  const data = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
  return data.user;
}

export async function executeCode(
  payload: {
    language: LanguageId;
    sourceCode: string;
    stdin: string;
    projectId?: string | null;
    projectName?: string;
    fileName?: string;
  },
  signal?: AbortSignal,
): Promise<ExecutionResult> {
  return apiFetch<ExecutionResult>('/api/execute', {
    method: 'POST',
    body: JSON.stringify(payload),
    signal,
  });
}

export interface AiResponse {
  reply: string;
  suggestedCode?: string;
  suggestedLanguage?: LanguageId;
}

export async function runAiAction(payload: {
  action: AiActionType;
  language: LanguageId;
  code: string;
  prompt?: string;
  targetLanguage?: LanguageId;
  compilerOutput?: string;
}): Promise<AiResponse> {
  return apiFetch<AiResponse>('/api/ai/action', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function runAiChat(payload: {
  language: LanguageId;
  code: string;
  compilerOutput?: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  question: string;
}): Promise<AiResponse> {
  return apiFetch<AiResponse>('/api/ai/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchProjects(): Promise<Project[]> {
  const data = await apiFetch<{ projects: Project[] }>('/api/projects');
  return data.projects;
}

export async function saveProjectRemote(project: Project): Promise<Project> {
  const data = await apiFetch<{ project: Project }>('/api/projects', {
    method: 'POST',
    body: JSON.stringify(project),
  });
  return data.project;
}

export async function renameProjectRemote(
  projectId: string,
  name: string,
): Promise<Project> {
  const data = await apiFetch<{ project: Project }>(
    `/api/projects/${encodeURIComponent(projectId)}/rename`,
    {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    },
  );
  return data.project;
}

export async function deleteProjectRemote(projectId: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
  });
}

export async function fetchHistory(): Promise<HistoryEntry[]> {
  const data = await apiFetch<{ history: HistoryEntry[] }>('/api/history');
  return data.history;
}

export async function clearHistoryRemote(): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/history', {
    method: 'DELETE',
  });
}
