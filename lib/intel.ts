import type { Intel, SourceHealth } from './types';
import { ARCHIVE } from './archive';
import { EXCHANGES } from './exchanges';
import { hacks, markets, mergeIncidents, news, status } from './collect';
import { dedupe, linkNews } from './classify';
import { aiOn, AI_MODEL, enrich } from './ai';
import { incidentIndex, risk } from './score';
import { cached } from './net';
import { ARCHIVE_DATE } from './config';

async function build(): Promise<Intel> {
  const health: SourceHealth[] = [];
  const [live, rawNews, st, mk] = await Promise.all([hacks(health), news(health), status(health), markets(health)]);
  const now = Date.now(), e = await enrich(dedupe(rawNews).slice(0, 220));
  if (aiOn()) health.push({ id: 'gemini', name: 'Gemini classification', type: 'AI', ok: !e.error, lastAttempt: now, lastSuccess: e.error ? null : now, items: e.classified, error: e.error });
  health.push({ id: 'archive', name: 'Bundled incident archive', type: 'Incident database', ok: true, lastAttempt: now, lastSuccess: ARCHIVE_DATE, items: ARCHIVE.length });
  const incidents = linkNews(mergeIncidents(ARCHIVE, live), e.items, now), newsOk = e.items.length > 0, reservesOk = !!health.find((h) => h.id === 'llama-protocols')?.ok;
  return {
    generated: now, exchanges: EXCHANGES, incidents, news: e.items, status: st, markets: mk, health,
    risk: Object.fromEntries(EXCHANGES.map((x) => [x.id, risk(x, incidents, e.items, st.find((s) => s.exchangeId === x.id), mk[x.id], newsOk, reservesOk, now)])),
    index: incidentIndex(incidents, now), ai: { enabled: aiOn(), classified: e.classified, model: aiOn() ? AI_MODEL() : undefined },
  };
}
export const getIntel = () => cached('intel', 5 * 60_000, build);
