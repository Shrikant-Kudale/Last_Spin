import model from '../../../data/model.json';
import { scoreRow, reasons, bandOf } from '../../../lib/scoring.js';
import { SIGNALS } from '../../../lib/signals.js';

const clean = (r) => {
  const o = {};
  for (const s of SIGNALS) { const v = Number(r?.[s.key] ?? 0); o[s.key] = Number.isFinite(v) ? Math.max(0, v) : 0; }
  return o;
};
const info = { version: model.version, type: model.type, threshold: model.threshold, trainedThrough: model.trainedThrough };

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: 'Body must be valid JSON.' }, { status: 400 }); }
  const list = Array.isArray(body?.records) ? body.records : body?.record ? [body.record] : null;
  if (!list || !list.length) return Response.json({ error: 'Send {"records":[{...}]} or {"record":{...}}.' }, { status: 400 });
  if (list.length > 5000) return Response.json({ error: 'Max 5000 records per request.' }, { status: 413 });
  const results = list.map((r) => {
    const row = clean(r), risk = scoreRow(model, row);
    return { id: r?.id ?? null, risk: +risk.toFixed(4), health: Math.round((1 - risk) * 100), band: bandOf(model, risk), reasons: reasons(model, row).slice(0, 3) };
  });
  return Response.json({ model: info, results });
}

export async function GET() {
  return Response.json({
    usage: 'POST {"records":[{"id":"sn1","s5":0,"s187":0,"s188":0,"s197":8,"s198":0,"d197":2,"temp":38,"hours":30000}]}',
    signals: SIGNALS.map(({ key, name, unit }) => ({ key, name, unit })), model: info,
  });
}
