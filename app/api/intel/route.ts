import { getIntel } from '@/lib/intel';
export const dynamic = 'force-dynamic'; export const maxDuration = 60;
export async function GET() {
  const x = await getIntel();
  return Response.json(x, { headers: { 'Cache-Control': 'public, max-age=30, s-maxage=240, stale-while-revalidate=900' } });
}
