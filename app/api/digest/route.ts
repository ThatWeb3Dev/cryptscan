import { getIntel } from '@/lib/intel';
import { APP, DAY } from '@/lib/config';
import { timingSafeEqual } from 'node:crypto';
export const dynamic = 'force-dynamic'; export const maxDuration = 60;
/** Called once a day by Vercel Cron, which sends CRON_SECRET automatically. Sends only to the owner's own chat or webhook. */
export async function GET(req: Request) {
  const want = Buffer.from(`Bearer ${process.env.CRON_SECRET ?? ''}`), got = Buffer.from(req.headers.get('authorization') ?? '');
  if (!process.env.CRON_SECRET || want.length !== got.length || !timingSafeEqual(want, got)) return Response.json({ error: 'Not authorised' }, { status: 401 });
  const { TELEGRAM_BOT_TOKEN: tok, TELEGRAM_CHAT_ID: chat, DIGEST_WEBHOOK_URL: hook } = process.env;
  if (!(tok && chat) && !hook) return Response.json({ sent: [], note: 'No channel configured' });
  const x = await getIntel(), now = Date.now(), inc = x.incidents.filter((i) => now - i.occurred < 2 * DAY).slice(0, 6), nw = x.news.filter((n) => now - n.t < DAY && n.group !== 'general').slice(0, 8);
  const text = [`${APP} daily digest`, `Incident index ${x.index.value}/100 (${x.index.change >= 0 ? '+' : ''}${x.index.change})`, '', 'Incidents', ...(inc.length ? inc.map((i) => `• ${i.title} [${i.verification}] ${i.sources[0].url}`) : ['None recorded in the last two days.']), '', 'Headlines', ...(nw.length ? nw.map((n) => `• ${n.title} (${n.source}) ${n.url}`) : ['None collected.'])].join('\n');
  const post = async (name: string, url: string, body: object) => { try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) }); return { name, ok: r.ok }; } catch { return { name, ok: false }; } };
  return Response.json({ sent: await Promise.all([...(tok && chat ? [post('telegram', `https://api.telegram.org/bot${tok}/sendMessage`, { chat_id: chat, text: text.slice(0, 4000), disable_web_page_preview: true })] : []), ...(hook ? [post('webhook', hook, { content: text.slice(0, 1900), text: text.slice(0, 3500) })] : [])]) });
}
