import { getReserves } from '@/lib/reserves';
export const dynamic = 'force-dynamic'; export const maxDuration = 60;
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const r = await getReserves((await params).slug);
    if (!r) return Response.json({ error: 'No publicly tracked reserve wallets for this exchange' }, { status: 404 });
    return Response.json(r, { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=21600' } });
  } catch (e) { return Response.json({ error: (e as Error).message }, { status: 502 }); }
}
