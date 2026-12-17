import { GoogleGenAI } from '@google/genai';
import { SUPPORTED_LANGUAGES, type LanguageId } from '../src/shared/languages.ts';
import type { AiActionType } from '../src/shared/types.ts';

const DEFAULT_MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildSystemInstruction(language: LanguageId): string {
  const lang = SUPPORTED_LANGUAGES[language];
  return [
    `You are CODEX AI, a senior software engineer and compiler assistant inside an online IDE.`,
    `The user is currently working in ${lang.name} (${lang.version}).`,
    `Be concise, accurate, and practical.`,
    `When returning modified, fixed, generated, optimized, commented, or converted source code, ALWAYS include the complete runnable code inside a single fenced markdown code block (\`\`\`${lang.monacoLanguage} ... \`\`\`) so the user can apply it directly to their editor with one click.`,
    `Do not invent fake compiler output or pretend you ran the code.`,
  ].join(' ');
}

function extractFirstCodeBlock(markdown: string): string | undefined {
  const match = markdown.match(/```[a-zA-Z0-9_+-]*\n([\s\S]*?)```/);
  return match ? match[1].trimEnd() : undefined;
}

export interface AiActionInput {
  action: AiActionType;
  language: LanguageId;
  code: string;
  prompt?: string;
  targetLanguage?: LanguageId;
  compilerOutput?: string;
}

export interface AiResult {
  reply: string;
  suggestedCode?: string;
  suggestedLanguage?: LanguageId;
}

export async function runAiAction(input: AiActionInput): Promise<AiResult> {
  const ai = getGeminiClient();
  const lang = SUPPORTED_LANGUAGES[input.language];
  const targetLang = input.targetLanguage
    ? SUPPORTED_LANGUAGES[input.targetLanguage]
    : lang;

  const compilerContext = input.compilerOutput?.trim()
    ? `\n\nLatest compiler/runtime output:\n\`\`\`\n${input.compilerOutput.slice(0, 6000)}\n\`\`\``
    : '';

  let userPrompt = '';
  let responseLang: LanguageId = input.language;

  switch (input.action) {
    case 'explain':
      userPrompt = `Explain the following ${lang.name} code clearly, line by line or section by section, highlighting inputs, control flow, complexity, and any subtle edge cases:\n\n\`\`\`${lang.monacoLanguage}\n${input.code}\n\`\`\``;
      break;
    case 'fix':
      userPrompt = `Analyze the following ${lang.name} code for syntax errors, runtime issues, and logical bugs.${compilerContext}\n\nExplain every error found and provide the complete corrected ${lang.name} program in a fenced code block.\n\n\`\`\`${lang.monacoLanguage}\n${input.code}\n\`\`\``;
      break;
    case 'generate':
      userPrompt = `Write a clean, complete, runnable ${lang.name} (${lang.version}) program for the following instruction:\n\n"${input.prompt || 'Create a helpful starter algorithm example'}"\n\nInclude brief usage notes and place the full runnable code inside a \`\`\`${lang.monacoLanguage}\`\`\` block.`;
      break;
    case 'optimize':
      userPrompt = `Optimize the following ${lang.name} code for readability, algorithmic efficiency, and clean structure without changing its intended behavior. Summarize the improvements and provide the complete updated code in a \`\`\`${lang.monacoLanguage}\`\`\` block:\n\n\`\`\`${lang.monacoLanguage}\n${input.code}\n\`\`\``;
      break;
    case 'comments':
      userPrompt = `Add clear, concise docstrings and helpful inline comments explaining the intent of non-obvious logic to the following ${lang.name} code. Return the complete commented code in a \`\`\`${lang.monacoLanguage}\`\`\` block:\n\n\`\`\`${lang.monacoLanguage}\n${input.code}\n\`\`\``;
      break;
    case 'convert':
      responseLang = targetLang.id;
      userPrompt = `Convert the following ${lang.name} code to idiomatic, runnable ${targetLang.name} (${targetLang.version}). Note any important language differences and provide the complete converted program inside a \`\`\`${targetLang.monacoLanguage}\`\`\` block:\n\n\`\`\`${lang.monacoLanguage}\n${input.code}\n\`\`\``;
      break;
  }

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    input: userPrompt,
    system_instruction: buildSystemInstruction(responseLang),
    store: false,
  });

  const reply = interaction.output_text?.trim();
  if (!reply) {
    throw new Error('Gemini returned an empty response. Please try again.');
  }

  const suggestedCode = input.action === 'explain' ? undefined : extractFirstCodeBlock(reply);

  return {
    reply,
    suggestedCode,
    suggestedLanguage: suggestedCode ? responseLang : undefined,
  };
}

export interface ChatTurnInput {
  language: LanguageId;
  code: string;
  compilerOutput?: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  question: string;
}

export async function runAiChat(input: ChatTurnInput): Promise<AiResult> {
  const ai = getGeminiClient();
  const lang = SUPPORTED_LANGUAGES[input.language];

  const historySummary = input.messages
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Developer' : 'CODEX AI'}: ${m.content}`)
    .join('\n\n');

  const compilerSection = input.compilerOutput?.trim()
    ? `\nRecent Compiler/Runtime Output:\n\`\`\`\n${input.compilerOutput.slice(0, 4000)}\n\`\`\``
    : '';

  const fullPrompt = [
    `Current Active File (${lang.name} ${lang.version}):`,
    `\`\`\`${lang.monacoLanguage}`,
    input.code.slice(0, 20000),
    `\`\`\``,
    compilerSection,
    historySummary ? `\nPrevious Conversation:\n${historySummary}` : '',
    `\nDeveloper Question:\n${input.question}`,
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    input: fullPrompt,
    system_instruction: buildSystemInstruction(input.language),
    store: false,
  });

  const reply = interaction.output_text?.trim();
  if (!reply) {
    throw new Error('Gemini returned an empty response. Please try again.');
  }

  const suggestedCode = extractFirstCodeBlock(reply);
  return {
    reply,
    suggestedCode,
    suggestedLanguage: suggestedCode ? input.language : undefined,
  };
}
