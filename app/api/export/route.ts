import { getIntel } from '@/lib/intel';
export const dynamic = 'force-dynamic'; export const maxDuration = 60;
const cell = (v: unknown) => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s)) s = `'${s}`; return `"${s.replaceAll('"', '""')}"`; };
export async function GET() {
  const { incidents } = await getIntel();
  const rows = incidents.map((i) => [i.id, i.exchange, new Date(i.occurred).toISOString().slice(0, 10), i.group, i.category, i.lossUsd, i.recoveredUsd, i.severity, i.verification, i.status, i.customers, i.chains.join('; '), i.title, i.sources.map((s) => s.url).join(' ')].map(cell).join(','));
  return new Response(['id,exchange,date,group,category,loss_usd,recovered_usd,severity,verification,status,customers,networks,title,sources', ...rows].join('\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="cryptscan-incidents.csv"' } });
}
