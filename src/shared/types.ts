import type { LanguageId } from './languages.ts';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface ProjectFile {
  id: string;
  name: string;
  language: LanguageId;
  content: string;
}

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  files: ProjectFile[];
  activeFileId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExecutionResult {
  statusId: number;
  status: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  message: string;
  time: string | null;
  memory: number | null;
  language: LanguageId;
  token?: string;
}

export interface HistoryEntry {
  id: string;
  ownerId: string;
  projectId: string | null;
  projectName: string;
  fileName: string;
  language: LanguageId;
  code: string;
  stdin: string;
  status: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  time: string | null;
  memory: number | null;
  createdAt: string;
}

export type AiActionType =
  | 'explain'
  | 'fix'
  | 'generate'
  | 'optimize'
  | 'comments'
  | 'convert';

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedCode?: string;
  suggestedLanguage?: LanguageId;
  action?: AiActionType | 'chat';
  createdAt: string;
}
