import { NextRequest, NextResponse } from 'next/server';
import { cors, talkingOff, overLimit, clientIp } from '@/lib/card/guard';

/**
 * POST /api/card/listen — the guest's voice (audio/webm or audio/mp4 body) to text, with
 * Rene's Adventures' own OpenAI key. The audio is passed straight to the transcription call
 * and is not saved anywhere by us.
 */
export const runtime = 'nodejs';
export const maxDuration = 30;

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function POST(req: NextRequest) {
  const h = cors(req);
  if (await talkingOff()) return NextResponse.json({ text: '', off: true }, { headers: h });
  if (await overLimit(`listen:${clientIp(req)}`, 40, 600)) return NextResponse.json({ text: '', limited: true }, { headers: h });
  const type = req.headers.get('content-type') || 'audio/webm';
  const audio = await req.arrayBuffer();
  if (!audio.byteLength || audio.byteLength > 4_000_000) return NextResponse.json({ error: 'audio missing or too long' }, { status: 400, headers: h });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return NextResponse.json({ text: '', error: 'no key' }, { headers: h });
  try {
    const f = new FormData();
    f.append('file', new Blob([audio], { type }), type.includes('mp4') ? 'voice.mp4' : 'voice.webm');
    f.append('model', process.env.CARD_STT_MODEL || 'gpt-4o-mini-transcribe');
    f.append('language', 'en');
    const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: f });
    const j = (await r.json()) as { text?: string };
    return NextResponse.json({ text: j?.text || '' }, { headers: h });
  } catch (e) {
    console.error('[card-listen]', e instanceof Error ? e.message : e);
    return NextResponse.json({ text: '', error: 'failed' }, { headers: h });
  }
}
