import { NextRequest, NextResponse, after } from 'next/server';
import { liaReply } from '@/lib/lia-brain';
import { captureChatLead } from '@/lib/lia-chat-lead';
import { cors, talkingOff, overLimit, clientIp, visitId } from '@/lib/card/guard';

/**
 * POST /api/card/talk — Rene's AI twin on the hologram card.
 * Body: { messages: [{role, content}], visit, voice?: boolean, nudge?: boolean }
 * Returns { say, handoff, audio? (mp3 base64), off? }
 *
 * Same brain, knowledge and limits as the website Lia (src/lib/lia-brain, channel 'card').
 * Contact details a guest types become a lead in Rene's Desk via captureChatLead, exactly
 * like the website chat. Guest audio never reaches this route (see /api/card/listen).
 */
export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_TURNS = 20; // guest messages per visit
const DISCLOSURE = "Hi, I'm Rene's AI twin. ";
const OFFLINE = "I can't talk right now. Tap Connect me to Rene and the real me will answer on WhatsApp.";

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

/**
 * Words the voice must say, not spell. ElevenLabs reads "BBQ" as B-B-Q and "Caye" as "kay";
 * locals say "barbecue" and "key". Add to this list whenever the voice trips on a word.
 */
const SAY: Array<[RegExp, string]> = [
  [/\bBBQ'?s?\b/gi, 'barbecue'],
  [/\bAmbergris Caye\b/gi, 'Ambergris Key'],
  [/\bCaye Caulker\b/gi, 'Key Caulker'],
  [/\bcayes\b/gi, 'keys'],
  [/\bcaye\b/gi, 'key'],
  [/\bhrs?\b/gi, 'hours'],
  [/\bmins?\b/gi, 'minutes'],
  [/\bapprox\.?/gi, 'about'],
  [/\be\.g\./gi, 'for example'],
  [/\bWhatsApp\b/g, 'WhatsApp'],
  [/\$\s?(\d[\d,]*)(?:\.\d+)?/g, '$1 dollars'],
  [/(\d+)\s?%/g, '$1 percent'],
  [/&/g, ' and '],
  [/\s*[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\s*/gu, ' '],
  [/[*_#>`~|]/g, ''],
];
export function speakable(text: string): string {
  let t = text;
  for (const [re, to] of SAY) t = t.replace(re, to);
  return t.replace(/\s{2,}/g, ' ').trim();
}

async function speak(text: string): Promise<string | null> {
  const key = process.env.ELEVENLABS_API_KEY;
  const id = process.env.CARD_VOICE_ID;
  if (!key || !id || !text) return null;
  // eleven_v3 sounds the most like a person talking (Eddy, 20 Dec: v2 sounded mechanical).
  // CARD_VOICE_MODEL=eleven_multilingual_v2 switches back if v3 ever misbehaves.
  const model = process.env.CARD_VOICE_MODEL || 'eleven_v3';
  const settings =
    model === 'eleven_v3'
      ? { stability: 0.5, similarity_boost: 0.85 }
      : { stability: 0.38, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true, speed: Number(process.env.CARD_VOICE_SPEED || '1.0') };
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${id}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ text: speakable(text).slice(0, 600), model_id: model, voice_settings: settings }),
    });
    if (!r.ok) {
      console.error('[card] voice', model, r.status, (await r.text()).slice(0, 200));
      return null;
    }
    return Buffer.from(await r.arrayBuffer()).toString('base64');
  } catch (e) {
    console.error('[card] voice', e instanceof Error ? e.message : e);
    return null;
  }
}

export async function POST(req: NextRequest) {
  const h = cors(req);
  const reply = (o: Record<string, unknown>, status = 200) => NextResponse.json(o, { status, headers: h });
  let body: { messages?: Array<{ role: string; content: string }>; visit?: string; voice?: boolean; nudge?: boolean; greeted?: boolean };
  try {
    body = await req.json();
  } catch {
    return reply({ error: 'bad request' }, 400);
  }
  if (await talkingOff()) return reply({ say: OFFLINE, off: true });

  const ip = clientIp(req);
  const visit = visitId(body.visit);
  if ((await overLimit(`ip:${ip}`, 60, 600)) || (visit !== 'none' && (await overLimit(`v:${visit}`, MAX_TURNS + 2, 6 * 3600)))) {
    return reply({ say: "Let's keep going on WhatsApp. Tap Connect me to Rene.", limited: true });
  }

  const msgs = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-30)
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content.slice(0, 800) }));
  if (body.nudge) {
    // 90 s of quiet on the card: one short, light follow-up (the card sends this at most twice, text only).
    if (!msgs.length || msgs[msgs.length - 1].role !== 'assistant') return reply({ error: 'nothing to follow up' }, 400);
    msgs.push({ role: 'user', content: '(The guest went quiet. Ask one short, friendly question to pick it back up. One sentence.)' });
  }
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  const last = msgs[msgs.length - 1];
  if (!last || last.role !== 'user') return reply({ error: 'nothing to answer' }, 400);
  if (msgs.filter((m) => m.role === 'user').length > MAX_TURNS) {
    return reply({ say: "I've loved chatting! Tap Connect me to Rene and let's sort out your day on WhatsApp.", limited: true });
  }
  const first = !msgs.some((m) => m.role === 'assistant');

  try {
    const result = await liaReply({ channel: 'card', history: msgs, message: last.content, context: { pageName: 'hologram card' } });
    let say = result.text || OFFLINE;
    // The card shows its own opening line ("Hi, I'm Rene's AI twin…") and sends greeted:true.
    if (first && !body.greeted && !/AI twin/i.test(say)) say = DISCLOSURE + say;
    const handoff = result.handoffs.length ? result.handoffs[0].reason : null;
    after(async () => {
      if (body.nudge) return;
      try {
        await captureChatLead(msgs, last.content, say, 'Hologram card', result.summary);
      } catch (err) {
        console.error('[card] lead capture failed (non-fatal)', err);
      }
      if (handoff) console.log('[card] handoff', { reason: handoff });
    });
    const audio = body.voice === false || body.nudge ? null : await speak(say);
    return reply({ say, handoff, audio });
  } catch (err) {
    console.error('[card]', err instanceof Error ? err.message : err);
    return reply({ say: OFFLINE, off: true });
  }
}
