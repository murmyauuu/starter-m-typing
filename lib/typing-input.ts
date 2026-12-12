import { TypingInput, type TypingInputType } from './schema';

export type TypingParseResult =
  | { ok: true; value: TypingInputType }
  | { ok: false; error: string };

export function parseTyping(raw: unknown): TypingParseResult {
  const result = TypingInput.safeParse(raw);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, error: result.error.issues[0]?.message ?? 'Invalid typing input' };
}
