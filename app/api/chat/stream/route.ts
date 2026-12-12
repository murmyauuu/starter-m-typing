import { subscribe } from '@/lib/hub';
import { formatSse, SSE_HEADERS } from '@/lib/sse';

export const dynamic = 'force-dynamic';

// Server-Sent Events: односторонний поток сервер → клиент.
// Для учебного проекта (один инстанс) этого достаточно; WebSocket потребовал бы
// кастомный сервер (node server.js + ws), что выходит за рамки Next.js App Router.
export async function GET() {
  const encoder = new TextEncoder();
  let unsubscribe: () => void = () => undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;

  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(formatSse(payload)));
      };

      send({ type: 'ready' });
      unsubscribe = subscribe((event) => send(event));

      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': ping\n\n'));
        } catch {
          // поток закрыт
        }
      }, 15_000);
    },
    cancel() {
      unsubscribe();
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}
