export type Verification = 'Officially confirmed' | 'Credibly reported' | 'Under investigation' | 'Unverified' | 'Disputed';
export type Severity = 'Critical' | 'High' | 'Moderate' | 'Low' | 'Unknown';
export type Resolution = 'Newly reported' | 'Ongoing' | 'Contained' | 'Recovering' | 'Resolved' | 'Unknown';
export type Group = 'security' | 'operational' | 'regulatory' | 'recovery' | 'general';
export type Kind = 'cex' | 'dex';

export interface Exchange {
  id: string; name: string; kind: Kind; country: string; lat: number | null; lon: number | null;
  site: string; aliases: string[]; llama?: string; cg?: string; defunct?: boolean;
}
export interface Source { label: string; url: string }
export interface TimelineEntry { t: number; text: string; source?: Source }
export interface Incident {
  id: string; exchangeId: string; exchange: string; title: string; group: Group; category: string;
  occurred: number; ingested: number; verification: Verification; severity: Severity; status: Resolution;
  lossUsd: number | null; lossNote?: string; otherEstimates: { usd: number; source: Source }[];
  recoveredUsd: number | null; customers: 'Covered' | 'Partly covered' | 'Not covered' | 'Pending' | 'Not affected' | 'Unknown';
  withdrawalsHalted: boolean; chains: string[]; summary: string; sources: Source[]; timeline: TimelineEntry[];
  origin: 'archive' | 'defillama' | 'headlines';
}
export interface NewsItem {
  id: string; title: string; original?: string; url: string; source: string; t: number; official: boolean;
  exchangeIds: string[]; group: Group; category: string; verification: Verification; severity: Severity;
  summary: string; summaryBy: 'publisher' | 'ai'; alsoReportedBy: Source[];
}
export type StatusLevel = 'Operational' | 'Degraded performance' | 'Partial outage' | 'Major outage' | 'Scheduled maintenance' | 'Unknown';
export interface ExchangeStatus {
  exchangeId: string; overall: StatusLevel; basis: 'Official status page' | 'Official status API' | 'Public API probe';
  url: string; components: { name: string; level: StatusLevel }[]; checked: number | null; error?: string;
}
export interface SourceHealth { id: string; name: string; type: string; ok: boolean; lastSuccess: number | null; lastAttempt: number; items: number; error?: string }
export interface Market { tvl?: number; change1d?: number | null; change7d?: number | null; logo?: string; chains?: string[]; volumeUsd?: number; volumeBtc?: number; year?: number | null; cgCountry?: string | null }
export interface Component { name: string; points: number; max: number; detail: string }
export interface Risk { score: number | null; level: string; coverage: number; confidence: 'High' | 'Medium' | 'Low'; components: Component[]; history: { t: number; v: number }[] }
export interface Intel {
  generated: number; exchanges: Exchange[]; incidents: Incident[]; news: NewsItem[]; status: ExchangeStatus[];
  markets: Record<string, Market>; health: SourceHealth[]; risk: Record<string, Risk>;
  index: { value: number; change: number; components: Component[]; history: { t: number; v: number }[] };
  ai: { enabled: boolean; classified: number; model?: string };
}
export interface Reserves {
  slug: string; fetched: number; history: { t: number; total: number; byAsset: Record<string, number> }[];
  latest: { asset: string; qty: number; usd: number }[];
  flows: { asset: string; d1: number | null; d7: number | null; d30: number | null }[];
  chainFlows: { chain: string; d1: number | null; d7: number | null; d30: number | null }[];
  daily: { t: number; net: number }[]; methodology?: string; asOf: number;
}
