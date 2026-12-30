import { getIntel } from '@/lib/intel';
import { answer } from '@/lib/ask';
import { limited } from '@/lib/net';
export const maxDuration = 60;
export async function POST(req: Request) {
  if (limited(req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local', 8)) return Response.json({ error: 'Too many questions. Wait a minute and ask again.' }, { status: 429 });
  let q = ''; try { q = String((await req.json()).q ?? '').trim().slice(0, 400); } catch {}
  if (q.length < 3) return Response.json({ error: 'Type a question first.' }, { status: 400 });
  return Response.json(await answer(q, await getIntel()), { headers: { 'Cache-Control': 'no-store' } });
}
