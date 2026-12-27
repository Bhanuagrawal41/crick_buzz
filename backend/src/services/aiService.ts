import Groq from 'groq-sdk';
import { env } from '../config/env.js';

export interface GroqChatClient {
  chat: {
    completions: {
      create: (params: {
        model: string;
        messages: { role: 'system' | 'user'; content: string }[];
        temperature?: number;
        max_tokens?: number;
      }) => Promise<{
        choices?: { message?: { content?: string | null } }[];
      }>;
    };
  };
}

export interface AiGenerateOptions {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  maxLength?: number;
  aiClient?: GroqChatClient;
}

const DEFAULT_AI_TIMEOUT_MS = 4000;

export async function generateAiText(
  prompt: string,
  options: AiGenerateOptions = {},
): Promise<string | null> {
  const apiKey = options.apiKey ?? env.GROQ_API_KEY;
  if (!apiKey && !options.aiClient) {
    return null;
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_AI_TIMEOUT_MS;
  const maxLength = options.maxLength ?? 600;
  const model = options.model ?? env.GROQ_MODEL;
  const client: GroqChatClient = options.aiClient ?? new Groq({ apiKey });

  let timer: NodeJS.Timeout | null = null;
  try {
    const response = await Promise.race([
      client.chat.completions.create({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 256,
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Groq request timeout')), timeoutMs);
      }),
    ]);

    const raw = response.choices?.[0]?.message?.content?.trim() ?? '';
    if (!raw) {
      return null;
    }

    return raw.length > maxLength ? raw.slice(0, maxLength).trim() : raw;
  } catch {
    // Never expose internal provider errors or API keys
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
