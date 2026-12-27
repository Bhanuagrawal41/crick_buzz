import { generateAiText, type GroqChatClient } from './aiService.js';

export interface ModerationResult {
  allowed: boolean;
  reason: string | null;
}

const MODERATION_TIMEOUT_MS = 3000;

/**
 * Fallback safety policy used both as a fast pre-screen and when Groq
 * moderation is unavailable, times out, or errors.
 */
const BLOCKED_PATTERNS: { pattern: RegExp; reason: string }[] = [
  {
    pattern: /\b(kill\s+yourself|kys|i\s+will\s+kill|die\s+in|murder\s+you)\b/i,
    reason: 'Threats or violent encouragement are not allowed.',
  },
  {
    pattern: /\b(fuck\s*you|motherfucker|bitch|asshole|bastard|slut|whore|cunt)\b/i,
    reason: 'Abusive or offensive language is not allowed.',
  },
  {
    pattern: /\b(nigger|faggot|retard|chink|spic|kike)\b/i,
    reason: 'Hate speech or slurs are not allowed.',
  },
  {
    pattern: /(https?:\/\/[^\s]+|www\.[^\s]+)/i,
    reason: 'External links and spam are not allowed in match chat.',
  },
];

export function runFallbackModeration(text: string): ModerationResult {
  for (const rule of BLOCKED_PATTERNS) {
    if (rule.pattern.test(text)) {
      return { allowed: false, reason: rule.reason };
    }
  }
  return { allowed: true, reason: null };
}

export interface ModerationOptions {
  apiKey?: string;
  timeoutMs?: number;
  aiClient?: GroqChatClient;
}

export async function moderateChatMessage(
  text: string,
  options: ModerationOptions = {},
): Promise<ModerationResult> {
  const fallbackResult = runFallbackModeration(text);
  if (!fallbackResult.allowed) {
    return fallbackResult;
  }

  const prompt = [
    'You are a strict cricket fan-chat moderator.',
    'Evaluate the following message for hate speech, harassment, targeted abuse, threats, violent encouragement, explicit profanity, or spam.',
    'Respond ONLY with valid JSON matching: {"allowed": boolean, "reason": string | null}.',
    'Keep reason brief, polite, and safe for end users if allowed is false.',
    `Message: ${JSON.stringify(text)}`,
  ].join('\n');

  const raw = await generateAiText(prompt, {
    apiKey: options.apiKey,
    timeoutMs: options.timeoutMs ?? MODERATION_TIMEOUT_MS,
    maxLength: 300,
    aiClient: options.aiClient,
  });

  if (!raw) {
    return fallbackResult;
  }

  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return fallbackResult;
    }

    const parsed = JSON.parse(jsonMatch[0]) as { allowed?: unknown; reason?: unknown };
    if (typeof parsed.allowed === 'boolean') {
      return {
        allowed: parsed.allowed,
        reason: parsed.allowed
          ? null
          : typeof parsed.reason === 'string' && parsed.reason.trim()
            ? parsed.reason.trim()
            : 'Your message was blocked by chat moderation.',
      };
    }

    return fallbackResult;
  } catch {
    return fallbackResult;
  }
}
