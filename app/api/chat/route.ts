import { NextResponse } from 'next/server';
import { publish } from '@/lib/hub';
import { parseMessage } from '@/lib/message-input';
import { createMessage, listMessages } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(await listMessages());
}

export async function POST(request: Request) {
  const raw = await request.json().catch(() => null);
  const parsed = parseMessage(raw);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const message = await createMessage(parsed.value);
  publish({ type: 'message', ...message });
  return NextResponse.json(message, { status: 201 });
}
