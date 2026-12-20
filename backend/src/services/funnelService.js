import { env } from '../config/env.js';
import {
  dbStatus,
  createRecord,
  updateRecord,
  listAllRecords,
  FUNNEL_FIELDS as F,
} from '../db/airtable.js';

// Funnel counts for the Monday KPIs: one Airtable row per day (Central
// time) per source in Sparkd HQ -> "Quiz Funnel".
//   viewed   = landing page loaded      (sent by the browser)
//   started  = her first answer         (sent by the browser)
//   finished = a real, scored submission (counted server-side only)
// Never throws and never blocks the quiz. At quiz traffic levels a read-then-
// write increment is fine; two hits in the same instant can undercount by 1.
export const FUNNEL_EVENTS = ['viewed', 'started', 'finished'];
const COLUMN = { viewed: F.viewed, started: F.started, finished: F.finished };

export function chicagoDate(now = new Date()) {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

export function funnelKey(date, source) {
  return `${date}|${source || 'other'}`;
}

function escapeFormula(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function recordFunnelEvent(type, source, { now, fetchImpl } = {}) {
  if (!FUNNEL_EVENTS.includes(type)) {
    return { error: '1. Unknown event type', status: 422 };
  }
  if (dbStatus() !== 'connected') {
    return { data: { counted: false }, status: 200 };
  }
  try {
    const date = chicagoDate(now);
    const src = source || 'other';
    const key = funnelKey(date, src);
    const [existing] = await listAllRecords(env.airtableFunnelTable, {
      filterByFormula: `{${F.key}} = '${escapeFormula(key)}'`,
      fetchImpl,
    });
    if (existing) {
      const current = Number(existing.fields?.[COLUMN[type]] || 0);
      await updateRecord(env.airtableFunnelTable, existing.id, { [COLUMN[type]]: current + 1 }, { fetchImpl });
    } else {
      await createRecord(env.airtableFunnelTable, {
        [F.key]: key,
        [F.date]: date,
        [F.source]: src,
        [F.viewed]: type === 'viewed' ? 1 : 0,
        [F.started]: type === 'started' ? 1 : 0,
        [F.finished]: type === 'finished' ? 1 : 0,
      }, { fetchImpl });
    }
    return { data: { counted: true }, status: 200 };
  } catch (err) {
    console.error(JSON.stringify({ event: 'funnel.failed', type, message: err.message }));
    return { data: { counted: false }, status: 200 };
  }
}
