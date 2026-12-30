import { getIntel } from '@/lib/intel';
import { APP } from '@/lib/config';
export const dynamic = 'force-dynamic'; export const maxDuration = 60;
const x = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
export async function GET(req: Request) {
  const o = new URL(req.url).origin, { incidents } = await getIntel();
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${APP} incidents</title><link>${o}</link><description>Publicly reported exchange incidents</description>${incidents.slice(0, 40).map((i) => `<item><title>${x(i.title)}</title><link>${o}/incidents/${x(i.id)}</link><guid>${o}/incidents/${x(i.id)}</guid><pubDate>${new Date(i.occurred).toUTCString()}</pubDate><description>${x(`${i.summary} Verification: ${i.verification}.`)}</description></item>`).join('')}</channel></rss>`, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 's-maxage=600' } });
}
