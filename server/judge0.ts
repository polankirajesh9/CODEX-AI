import { SUPPORTED_LANGUAGES, type LanguageId } from '../src/shared/languages.ts';
import type { ExecutionResult } from '../src/shared/types.ts';

const DEFAULT_JUDGE0_URL = 'https://ce.judge0.com';
const MAX_SOURCE_BYTES = 100 * 1024; // 100 KB
const MAX_STDIN_BYTES = 50 * 1024;   // 50 KB
const POLL_INTERVAL_MS = 450;
const MAX_POLL_ATTEMPTS = 35;        // ~15.75s max wall time

interface Judge0SubmissionResponse {
  token?: string;
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
  status?: {
    id: number;
    description: string;
  };
  error?: string;
}

function getJudge0Headers(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const apiKey = process.env.JUDGE0_API_KEY?.trim();
  const apiHost = process.env.JUDGE0_API_HOST?.trim();
  if (apiKey) {
    if (apiHost) {
      headers['X-RapidAPI-Key'] = apiKey;
      headers['X-RapidAPI-Host'] = apiHost;
    } else {
      headers['X-Auth-Token'] = apiKey;
    }
  }
  return headers;
}

function getJudge0BaseUrl(): string {
  const raw = process.env.JUDGE0_API_URL?.trim() || DEFAULT_JUDGE0_URL;
  return raw.replace(/\/+$/, '');
}

function encodeBase64(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64');
}

function decodeBase64(b64: string | null | undefined): string {
  if (!b64) return '';
  try {
    return Buffer.from(b64, 'base64').toString('utf8');
  } catch {
    return b64;
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Execution aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Execution aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function executeWithJudge0(
  language: LanguageId,
  sourceCode: string,
  stdin: string,
  signal?: AbortSignal,
): Promise<ExecutionResult> {
  if (Buffer.byteLength(sourceCode, 'utf8') > MAX_SOURCE_BYTES) {
    throw new Error('Source code exceeds the 100 KB limit.');
  }
  if (Buffer.byteLength(stdin, 'utf8') > MAX_STDIN_BYTES) {
    throw new Error('Standard input (stdin) exceeds the 50 KB limit.');
  }

  const langConfig = SUPPORTED_LANGUAGES[language];
  const baseUrl = getJudge0BaseUrl();
  const headers = getJudge0Headers();

  // Submit asynchronously so the client can cancel via AbortController
  const submitRes = await fetch(`${baseUrl}/submissions?base64_encoded=true&wait=false`, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      language_id: langConfig.judge0Id,
      source_code: encodeBase64(sourceCode),
      stdin: encodeBase64(stdin),
      cpu_time_limit: 5,
      cpu_extra_time: 1,
      wall_time_limit: 10,
      memory_limit: 128000,
      max_file_size: 1024,
    }),
  });

  if (!submitRes.ok) {
    const errText = await submitRes.text().catch(() => '');
    throw new Error(`Compiler service error (${submitRes.status}): ${errText || submitRes.statusText}`);
  }

  const created = (await submitRes.json()) as Judge0SubmissionResponse;
  if (!created.token) {
    throw new Error(created.error || 'Compiler service did not return a submission token.');
  }

  const token = created.token;
  let lastData: Judge0SubmissionResponse | null = null;

  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    await sleep(attempt === 0 ? 300 : POLL_INTERVAL_MS, signal);

    const pollRes = await fetch(
      `${baseUrl}/submissions/${encodeURIComponent(token)}?base64_encoded=true&fields=stdout,stderr,compile_output,message,time,memory,status,token`,
      { method: 'GET', headers, signal },
    );

    if (!pollRes.ok) {
      const errText = await pollRes.text().catch(() => '');
      throw new Error(`Compiler status check failed (${pollRes.status}): ${errText || pollRes.statusText}`);
    }

    const data = (await pollRes.json()) as Judge0SubmissionResponse;
    lastData = data;
    const statusId = data.status?.id ?? 0;

    // Judge0 status IDs: 1 = In Queue, 2 = Processing, >= 3 = Finished
    if (statusId >= 3) {
      return {
        statusId,
        status: data.status?.description || 'Completed',
        stdout: decodeBase64(data.stdout),
        stderr: decodeBase64(data.stderr),
        compileOutput: decodeBase64(data.compile_output),
        message: decodeBase64(data.message),
        time: data.time ?? null,
        memory: typeof data.memory === 'number' ? data.memory : null,
        language,
        token,
      };
    }
  }

  return {
    statusId: lastData?.status?.id ?? 5,
    status: 'Time Limit Exceeded',
    stdout: decodeBase64(lastData?.stdout),
    stderr: decodeBase64(lastData?.stderr) || 'Execution timed out waiting for sandbox completion.',
    compileOutput: decodeBase64(lastData?.compile_output),
    message: 'Sandbox polling timed out.',
    time: lastData?.time ?? null,
    memory: typeof lastData?.memory === 'number' ? lastData.memory : null,
    language,
    token,
  };
}
