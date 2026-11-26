import { explain } from '../../../lib/llm.js';
export const maxDuration = 30;

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { return Response.json({ error: 'Body must be valid JSON.' }, { status: 400 }); }
  const risk = Number(b?.risk);
  if (!Number.isFinite(risk) || !['Replace', 'Watch', 'Healthy'].includes(b?.band) || !Array.isArray(b?.reasons)) {
    return Response.json({ error: 'Need risk (number), band, reasons[].' }, { status: 400 });
  }
  const reasons = b.reasons.slice(0, 5).map((r) => ({ key: String(r.key).slice(0, 12), name: String(r.name).slice(0, 60), value: Number(r.value) || 0, contrib: Number(r.contrib) || 0 }));
  const out = await explain({ risk, band: b.band, reasons, modelName: String(b.modelName || 'LastSpin model').slice(0, 80), drive: String(b.drive || '').slice(0, 60) });
  return Response.json(out);
}
