import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { isValidLanguageId, LANGUAGE_LIST } from './src/shared/languages.ts';
import type { AiActionType, HistoryEntry, Project } from './src/shared/types.ts';
import {
  attachUser,
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  addHistoryForUser,
  authenticateUser,
  clearHistoryForUser,
  createUser,
  deleteProjectForUser,
  listHistoryForUser,
  listProjectsForUser,
  renameProjectForUser,
  saveProjectForUser,
  updateUserName,
} from './server/store.ts';
import { executeWithJudge0 } from './server/judge0.ts';
import { runAiAction, runAiChat } from './server/gemini.ts';

const PORT = Number(process.env.PORT) || 3000;
const VALID_AI_ACTIONS = new Set<AiActionType>([
  'explain',
  'fix',
  'generate',
  'optimize',
  'comments',
  'convert',
]);

function isValidEmail(email: unknown): email is string {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validateProjectPayload(body: unknown, ownerId: string): Project {
  if (!body || typeof body !== 'object') {
    throw new Error('Invalid project payload.');
  }
  const raw = body as Record<string, unknown>;
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name || name.length > 80) {
    throw new Error('Project name must be between 1 and 80 characters.');
  }
  const description = typeof raw.description === 'string' ? raw.description.slice(0, 300) : '';
  if (!Array.isArray(raw.files) || raw.files.length === 0 || raw.files.length > 25) {
    throw new Error('Project must include between 1 and 25 files.');
  }

  const files = raw.files.map((f, index) => {
    if (!f || typeof f !== 'object') {
      throw new Error(`Invalid file at index ${index}.`);
    }
    const file = f as Record<string, unknown>;
    const fileId =
      typeof file.id === 'string' && file.id.trim()
        ? file.id.trim().slice(0, 64)
        : `file_${crypto.randomUUID()}`;
    const fileName = typeof file.name === 'string' ? file.name.trim() : '';
    if (!fileName || fileName.length > 64) {
      throw new Error('File name must be between 1 and 64 characters.');
    }
    if (!isValidLanguageId(file.language)) {
      throw new Error(`Unsupported language for file ${fileName}.`);
    }
    const content = typeof file.content === 'string' ? file.content.slice(0, 100_000) : '';
    return {
      id: fileId,
      name: fileName,
      language: file.language,
      content,
    };
  });

  const activeFileId =
    typeof raw.activeFileId === 'string' && files.some((f) => f.id === raw.activeFileId)
      ? raw.activeFileId
      : files[0].id;

  const projectId =
    typeof raw.id === 'string' && /^[a-zA-Z0-9_-]{3,80}$/.test(raw.id)
      ? raw.id
      : `prj_${crypto.randomUUID()}`;

  const now = new Date().toISOString();
  return {
    id: projectId,
    ownerId,
    name,
    description,
    files,
    activeFileId,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: now,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));
  app.use(attachUser);

  // Health & Languages
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'CODEX AI', timestamp: new Date().toISOString() });
  });

  app.get('/api/languages', (_req: Request, res: Response) => {
    res.json({ languages: LANGUAGE_LIST });
  });

  app.get('/api/source-zip', (_req: Request, res: Response) => {
    const zipPath = path.resolve(process.cwd(), 'codex-ai.zip');
    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'Source archive is not generated yet.' });
      return;
    }
    res.download(zipPath, 'codex-ai.zip');
  });

  // Authentication endpoints
  app.post('/api/auth/signup', async (req: Request, res: Response) => {
    try {
      const { name, email, password } = req.body ?? {};
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
        res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Password must be at least 6 characters.' });
        return;
      }

      const user = await createUser(name, email, password);
      const token = signSessionToken(user.id);
      setSessionCookie(req, res, token);
      res.status(201).json({ user, token });
    } catch (err) {
      if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
      res.status(500).json({ error: 'Unable to create account right now.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body ?? {};
      if (!isValidEmail(email) || typeof password !== 'string' || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      const user = await authenticateUser(email, password);
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const token = signSessionToken(user.id);
      setSessionCookie(req, res, token);
      res.json({ user, token });
    } catch {
      res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user ?? null });
  });

  app.patch('/api/auth/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { name } = req.body ?? {};
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
        res.status(400).json({ error: 'Display name must be between 2 and 60 characters.' });
        return;
      }
      const updated = await updateUserName(req.user!.id, name);
      if (!updated) {
        res.status(404).json({ error: 'User profile not found.' });
        return;
      }
      res.json({ user: updated });
    } catch {
      res.status(500).json({ error: 'Unable to update profile.' });
    }
  });

  // Code Execution (Judge0 isolated sandbox)
  app.post('/api/execute', async (req: AuthenticatedRequest, res: Response) => {
    const controller = new AbortController();
    const onClose = () => {
      if (!res.writableFinished) {
        controller.abort();
      }
    };
    res.on('close', onClose);

    try {
      const { language, sourceCode, stdin, projectId, projectName, fileName } = req.body ?? {};
      if (!isValidLanguageId(language)) {
        res.status(400).json({ error: 'Unsupported programming language.' });
        return;
      }
      if (typeof sourceCode !== 'string' || !sourceCode.trim()) {
        res.status(400).json({ error: 'Source code cannot be empty.' });
        return;
      }
      const inputStr = typeof stdin === 'string' ? stdin : '';

      const result = await executeWithJudge0(language, sourceCode, inputStr, controller.signal);

      if (req.user) {
        const entry: HistoryEntry = {
          id: `hist_${crypto.randomUUID()}`,
          ownerId: req.user.id,
          projectId: typeof projectId === 'string' ? projectId : null,
          projectName: typeof projectName === 'string' && projectName.trim() ? projectName.trim() : 'Scratchpad',
          fileName: typeof fileName === 'string' && fileName.trim() ? fileName.trim() : `main.${language}`,
          language,
          code: sourceCode.slice(0, 50_000),
          stdin: inputStr.slice(0, 10_000),
          status: result.status,
          stdout: result.stdout.slice(0, 20_000),
          stderr: result.stderr.slice(0, 20_000),
          compileOutput: result.compileOutput.slice(0, 20_000),
          time: result.time,
          memory: result.memory,
          createdAt: new Date().toISOString(),
        };
        await addHistoryForUser(req.user.id, entry);
      }

      res.json(result);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        if (!res.headersSent) {
          res.status(499).json({ error: 'Execution cancelled by user.' });
        }
        return;
      }
      const message = err instanceof Error ? err.message : 'Code execution failed.';
      res.status(502).json({ error: message });
    } finally {
      res.off('close', onClose);
    }
  });

  // Gemini AI Coding Agent Actions
  app.post('/api/ai/action', async (req: Request, res: Response) => {
    try {
      const { action, language, code, prompt, targetLanguage, compilerOutput } = req.body ?? {};
      if (typeof action !== 'string' || !VALID_AI_ACTIONS.has(action as AiActionType)) {
        res.status(400).json({ error: 'Invalid AI action requested.' });
        return;
      }
      if (!isValidLanguageId(language)) {
        res.status(400).json({ error: 'Unsupported source language.' });
        return;
      }
      if (targetLanguage !== undefined && !isValidLanguageId(targetLanguage)) {
        res.status(400).json({ error: 'Unsupported target conversion language.' });
        return;
      }
      const codeStr = typeof code === 'string' ? code.slice(0, 50_000) : '';
      if (action !== 'generate' && !codeStr.trim()) {
        res.status(400).json({ error: 'Editor code cannot be empty for this action.' });
        return;
      }
      if (action === 'generate' && (typeof prompt !== 'string' || !prompt.trim())) {
        res.status(400).json({ error: 'Please enter a prompt describing the code to generate.' });
        return;
      }

      const result = await runAiAction({
        action: action as AiActionType,
        language,
        code: codeStr,
        prompt: typeof prompt === 'string' ? prompt.slice(0, 4000) : undefined,
        targetLanguage,
        compilerOutput: typeof compilerOutput === 'string' ? compilerOutput : undefined,
      });

      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI request failed.';
      res.status(500).json({ error: message });
    }
  });

  // Gemini AI Contextual Multi-Turn Chat
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const { language, code, compilerOutput, messages, question } = req.body ?? {};
      if (!isValidLanguageId(language)) {
        res.status(400).json({ error: 'Unsupported language.' });
        return;
      }
      if (typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Question cannot be empty.' });
        return;
      }

      const safeMessages = Array.isArray(messages)
        ? messages
            .filter(
              (m): m is { role: 'user' | 'assistant'; content: string } =>
                Boolean(m) &&
                (m.role === 'user' || m.role === 'assistant') &&
                typeof m.content === 'string',
            )
            .slice(-10)
        : [];

      const result = await runAiChat({
        language,
        code: typeof code === 'string' ? code : '',
        compilerOutput: typeof compilerOutput === 'string' ? compilerOutput : undefined,
        messages: safeMessages,
        question: question.trim().slice(0, 4000),
      });

      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI chat failed.';
      res.status(500).json({ error: message });
    }
  });

  // Project Management API (Authenticated Users)
  app.get('/api/projects', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const projects = await listProjectsForUser(req.user!.id);
      res.json({ projects });
    } catch {
      res.status(500).json({ error: 'Failed to load projects.' });
    }
  });

  app.post('/api/projects', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const project = validateProjectPayload(req.body, req.user!.id);
      const saved = await saveProjectForUser(req.user!.id, project);
      res.json({ project: saved });
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN') {
        res.status(403).json({ error: 'You do not have permission to edit this project.' });
        return;
      }
      const message = err instanceof Error ? err.message : 'Failed to save project.';
      res.status(400).json({ error: message });
    }
  });

  app.patch(
    '/api/projects/:id/rename',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const projectId = String(req.params.id || '');
        const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
        if (!name || name.length > 80) {
          res.status(400).json({ error: 'Project name must be between 1 and 80 characters.' });
          return;
        }
        const updated = await renameProjectForUser(req.user!.id, projectId, name);
        if (!updated) {
          res.status(404).json({ error: 'Project not found.' });
          return;
        }
        res.json({ project: updated });
      } catch (err) {
        if (err instanceof Error && err.message === 'FORBIDDEN') {
          res.status(403).json({ error: 'Permission denied.' });
          return;
        }
        res.status(500).json({ error: 'Failed to rename project.' });
      }
    },
  );

  app.delete('/api/projects/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const projectId = String(req.params.id || '');
      const deleted = await deleteProjectForUser(req.user!.id, projectId);
      if (!deleted) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN') {
        res.status(403).json({ error: 'Permission denied.' });
        return;
      }
      res.status(500).json({ error: 'Failed to delete project.' });
    }
  });

  // Coding History API (Authenticated Users)
  app.get('/api/history', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const history = await listHistoryForUser(req.user!.id);
      res.json({ history });
    } catch {
      res.status(500).json({ error: 'Failed to load coding history.' });
    }
  });

  app.delete('/api/history', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await clearHistoryForUser(req.user!.id);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to clear history.' });
    }
  });

  // Serve Frontend (Vite in dev, static dist in production)
  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('{*path}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CODEX AI server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CODEX AI server:', err);
  process.exit(1);
});
