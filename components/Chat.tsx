'use client';

import { useEffect, useRef, useState } from 'react';
import type { Message } from '@/lib/types';

type ChatEvent =
  | ({ type: 'message' } & Message)
  | { type: 'ready' }
  | { type: 'typing'; author: string; clientId: string };

function mergeMessages(current: Message[], incoming: Message[]): Message[] {
  const ids = new Set<string>();
  return [...current, ...incoming]
    .filter((message) => {
      if (ids.has(message.id)) return false;
      ids.add(message.id);
      return true;
    })
    .sort(
      (left, right) =>
        new Date(left.created_at).getTime() - new Date(right.created_at).getTime()
    );
}

export function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState<'connecting' | 'online' | 'offline'>('connecting');
  const [author, setAuthor] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [typingAuthor, setTypingAuthor] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const clientIdRef = useRef(Math.random().toString(36).slice(2));
  const lastTypingAtRef = useRef(0);
  const typingTimerRef = useRef<number | null>(null);
  const typingAuthorRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const source = new EventSource('/api/chat/stream');
    const clearTypingTimer = () => {
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
    };
    const hideTyping = () => {
      clearTypingTimer();
      typingAuthorRef.current = null;
      setTypingAuthor(null);
    };

    source.onopen = () => setStatus('online');
    source.onerror = () => setStatus('offline');
    source.onmessage = (event) => {
      const data = JSON.parse(event.data) as ChatEvent;
      if (data.type === 'message') {
        setMessages((prev) => mergeMessages(prev, [data]));
        if (data.author === typingAuthorRef.current) hideTyping();
      } else if (data.type === 'typing' && data.clientId !== clientIdRef.current) {
        clearTypingTimer();
        typingAuthorRef.current = data.author;
        setTypingAuthor(data.author);
        typingTimerRef.current = window.setTimeout(() => {
          typingAuthorRef.current = null;
          setTypingAuthor(null);
          typingTimerRef.current = null;
        }, 3_000);
      }
    };

    async function loadHistory() {
      try {
        const response = await fetch('/api/chat');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const history = (await response.json()) as Message[];
        if (!cancelled) setMessages((prev) => mergeMessages(prev, history));
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : 'Не удалось загрузить историю');
        }
      }
    }

    void loadHistory();

    return () => {
      cancelled = true;
      source.close();
      clearTypingTimer();
      typingAuthorRef.current = null;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const payload = { author: author.trim() || 'Аноним', text: text.trim() };
    if (!payload.text) return;
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? `HTTP ${res.status}`);
      return;
    }
    setText('');
  }

  function handleTextChange(value: string) {
    setText(value);
    if (!value.trim()) return;

    const now = Date.now();
    if (now - lastTypingAtRef.current < 1_000) return;
    lastTypingAtRef.current = now;

    const payload = {
      author: author.trim() || 'Аноним',
      clientId: clientIdRef.current,
    };
    void fetch('/api/chat/typing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then((response) => {
      if (!response.ok) setError(`HTTP ${response.status}`);
    }).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : 'Не удалось отправить статус печати');
    });
  }

  return (
    <>
      <p className="muted">
        {status === 'online' ? 'онлайн' : status === 'connecting' ? 'подключение…' : 'нет соединения'}
      </p>
      {error && <p className="error">Ошибка: {error}</p>}

      <div className="chat">
        {messages.length === 0 && <p className="muted">Сообщений пока нет.</p>}
        {messages.map((message) => (
          <div key={message.id} className="chat-message">
            <strong>{message.author}</strong>{' '}
            <span className="muted">{new Date(message.created_at).toLocaleTimeString('ru-RU')}</span>
            <p>{message.text}</p>
          </div>
        ))}
        {typingAuthor && <p className="muted">{typingAuthor} печатает…</p>}
        <div ref={bottomRef} />
      </div>

      <form className="chat-form" onSubmit={send}>
        <input placeholder="Ваше имя" value={author} onChange={(e) => setAuthor(e.target.value)} />
        <input placeholder="Сообщение" value={text} onChange={(e) => handleTextChange(e.target.value)} />
        <button type="submit" disabled={status === 'offline'}>
          Отправить
        </button>
      </form>
    </>
  );
}
