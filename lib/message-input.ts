import { MessageInput, type MessageInputType } from './schema';

export type ParseResult =
  | { ok: true; value: MessageInputType }
  | { ok: false; error: string };

export function parseMessage(raw: unknown): ParseResult {
  const result = MessageInput.safeParse(raw);
  if (!result.success) {
    return { ok: false, error: result.error.issues[0].message };
  }
  return { ok: true, value: result.data };
}
