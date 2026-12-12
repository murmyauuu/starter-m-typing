import type { Message } from './types';

export type ChatEvent =
  | ({ type: 'message' } & Message)
  | { type: 'typing'; author: string; clientId: string };

type Listener = (event: ChatEvent) => void;

// В одном инстансе достаточно Set; при нескольких инстансах нужен Redis/pub-sub
type HubGlobal = typeof globalThis & {
  __chatListeners?: Set<Listener>;
};

const hubGlobal = globalThis as HubGlobal;
const listeners = hubGlobal.__chatListeners ?? new Set<Listener>();
hubGlobal.__chatListeners = listeners;

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function publish(event: ChatEvent): void {
  for (const listener of listeners) {
    try {
      listener(event);
    } catch {
      // слушатель мог отключиться — не роняем остальных
    }
  }
}

export function subscribersCount(): number {
  return listeners.size;
}
