import { FunnelDay } from '../models/FunnelDay.js';
import { dbStatus } from '../db/connect.js';
import { chicagoDate, writeFunnelRow } from './googleSheetsService.js';

export const FUNNEL_EVENTS = ['viewed', 'started', 'finished'];

// Count one funnel event for today + source, then mirror today's totals to
// the Sheet. Never throws and never blocks the quiz: without a database the
// event is simply not counted.
export async function recordFunnelEvent(type, source) {
  if (!FUNNEL_EVENTS.includes(type)) {
    return { error: '1. Unknown event type', status: 422 };
  }
  if (dbStatus() !== 'connected') {
    return { data: { counted: false }, status: 200 };
  }
  try {
    const date = chicagoDate();
    const doc = await FunnelDay.findOneAndUpdate(
      { date, source },
      { $inc: { [type]: 1 } },
      { upsert: true, new: true },
    ).lean();
    const sheet = await writeFunnelRow(doc);
    return { data: { counted: true, sheetSynced: sheet.data.synced }, status: 200 };
  } catch (err) {
    console.error(`[funnel] ${type} failed: ${err.message}`);
    return { data: { counted: false }, status: 200 };
  }
}
