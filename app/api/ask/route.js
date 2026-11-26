import { ask } from '../../../lib/llm.js';
export const maxDuration = 30;

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { return Response.json({ error: 'Body must be valid JSON.' }, { status: 400 }); }
  const question = String(b?.question || '').trim().slice(0, 400);
  const c = b?.context;
  if (!question) return Response.json({ error: 'Ask a question.' }, { status: 400 });
  if (!c || !c.fleet || !Array.isArray(c.byModel) || !Array.isArray(c.byManufacturer) || !Array.isArray(c.ageBands) || !c.bands || !c.model || JSON.stringify(c).length > 14000) {
    return Response.json({ error: 'Missing or oversized fleet context.' }, { status: 400 });
  }
  return Response.json(await ask({ question, context: c }));
}
