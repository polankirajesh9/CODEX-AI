import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type { HistoryEntry, Project, UserProfile } from '../src/shared/types.ts';

interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

interface StoreData {
  users: StoredUser[];
  projects: Project[];
  history: HistoryEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), '.codex-data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

let writeQueue: Promise<void> = Promise.resolve();

async function ensureStoreFile(): Promise<StoreData> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    const initial: StoreData = { users: [], projects: [], history: [] };
    await fs.writeFile(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

async function readStore(): Promise<StoreData> {
  await writeQueue;
  return ensureStoreFile();
}

async function mutateStore<T>(mutator: (data: StoreData) => T | Promise<T>): Promise<T> {
  let result!: T;
  const run = writeQueue.then(async () => {
    const data = await ensureStoreFile();
    result = await mutator(data);
    const tmpFile = `${DATA_FILE}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmpFile, DATA_FILE);
  });
  writeQueue = run.catch(() => {});
  await run;
  return result;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function sanitizeUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

export async function createUser(name: string, email: string, password: string): Promise<UserProfile> {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanName = name.trim();
  return mutateStore((data) => {
    const exists = data.users.some((u) => u.email === normalizedEmail);
    if (exists) {
      throw new Error('EMAIL_EXISTS');
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const user: StoredUser = {
      id: `usr_${crypto.randomUUID()}`,
      name: cleanName,
      email: normalizedEmail,
      passwordHash: hashPassword(password, salt),
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };
    data.users.push(user);
    return sanitizeUser(user);
  });
}

export async function authenticateUser(email: string, password: string): Promise<UserProfile | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const data = await readStore();
  const user = data.users.find((u) => u.email === normalizedEmail);
  if (!user) return null;
  if (!verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    return null;
  }
  return sanitizeUser(user);
}

export async function findUserById(userId: string): Promise<UserProfile | null> {
  const data = await readStore();
  const user = data.users.find((u) => u.id === userId);
  return user ? sanitizeUser(user) : null;
}

export async function updateUserName(userId: string, name: string): Promise<UserProfile | null> {
  const cleanName = name.trim();
  return mutateStore((data) => {
    const user = data.users.find((u) => u.id === userId);
    if (!user) return null;
    user.name = cleanName;
    return sanitizeUser(user);
  });
}

export async function listProjectsForUser(ownerId: string): Promise<Project[]> {
  const data = await readStore();
  return data.projects
    .filter((p) => p.ownerId === ownerId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveProjectForUser(ownerId: string, project: Project): Promise<Project> {
  return mutateStore((data) => {
    const now = new Date().toISOString();
    const index = data.projects.findIndex((p) => p.id === project.id);
    if (index >= 0) {
      if (data.projects[index].ownerId !== ownerId) {
        throw new Error('FORBIDDEN');
      }
      const updated: Project = {
        ...project,
        ownerId,
        createdAt: data.projects[index].createdAt,
        updatedAt: now,
      };
      data.projects[index] = updated;
      return updated;
    }
    const created: Project = {
      ...project,
      ownerId,
      createdAt: project.createdAt || now,
      updatedAt: now,
    };
    data.projects.push(created);
    return created;
  });
}

export async function renameProjectForUser(
  ownerId: string,
  projectId: string,
  name: string,
): Promise<Project | null> {
  return mutateStore((data) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return null;
    if (project.ownerId !== ownerId) {
      throw new Error('FORBIDDEN');
    }
    project.name = name.trim();
    project.updatedAt = new Date().toISOString();
    return project;
  });
}

export async function deleteProjectForUser(ownerId: string, projectId: string): Promise<boolean> {
  return mutateStore((data) => {
    const index = data.projects.findIndex((p) => p.id === projectId);
    if (index < 0) return false;
    if (data.projects[index].ownerId !== ownerId) {
      throw new Error('FORBIDDEN');
    }
    data.projects.splice(index, 1);
    return true;
  });
}

export async function listHistoryForUser(ownerId: string): Promise<HistoryEntry[]> {
  const data = await readStore();
  return data.history
    .filter((h) => h.ownerId === ownerId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 100);
}

export async function addHistoryForUser(ownerId: string, entry: HistoryEntry): Promise<HistoryEntry> {
  return mutateStore((data) => {
    const saved: HistoryEntry = {
      ...entry,
      ownerId,
      createdAt: entry.createdAt || new Date().toISOString(),
    };
    data.history.unshift(saved);
    // Keep at most 200 entries per user to bound storage
    const userEntries = data.history.filter((h) => h.ownerId === ownerId);
    if (userEntries.length > 200) {
      const oldestAllowed = userEntries[199].createdAt;
      data.history = data.history.filter(
        (h) => h.ownerId !== ownerId || h.createdAt >= oldestAllowed,
      );
    }
    return saved;
  });
}

export async function clearHistoryForUser(ownerId: string): Promise<void> {
  await mutateStore((data) => {
    data.history = data.history.filter((h) => h.ownerId !== ownerId);
  });
}
