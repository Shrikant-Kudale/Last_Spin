import model from '../../../data/model.json';
import { providerStatus } from '../../../lib/llm.js';
export const dynamic = 'force-dynamic';
export async function GET() {
  return Response.json({ ok: true, model: model.version, providers: providerStatus(), order: 'cache > gemini > openrouter > pollinations > ollama > template' });
}
