// Zero-cost AI routing: cache -> Gemini (free key, optional) -> OpenRouter (free model, optional)
// -> Pollinations (keyless) -> Ollama (self-hosted, optional) -> deterministic template. Never throws.
const cache = new Map();
const SYSTEM = 'You are a storage reliability engineer writing for data scientists and operators. Be concrete, under 140 words, no markdown headings. Say what the signals mean, how confident the evidence is, and what to do next.';

const prompt = (p) => `A hard drive was scored by a failure-prediction model (${p.modelName}).
Risk score: ${p.risk.toFixed(3)} (0 = healthy, 1 = about to fail). Recommendation band: ${p.band}.
Drive model: ${p.drive || 'unknown'}.
Top contributing signals: ${p.reasons.map((r) => `${r.name} = ${r.value} (contribution ${r.contrib})`).join('; ') || 'none above zero'}.
Explain the score and recommend an action.`;

async function post(url, body, headers = {}, ms = 9000) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`${res.status}`);
  return res;
}

const PROVIDERS = [
  { name: 'gemini', enabled: () => !!process.env.GEMINI_API_KEY, run: async (p) => {
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const res = await post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
        { systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: 'user', parts: [{ text: prompt(p) }] }] });
      return (await res.json()).candidates?.[0]?.content?.parts?.map((x) => x.text).join('');
  } },
  { name: 'openrouter', enabled: () => !!process.env.OPENROUTER_API_KEY, run: async (p) => {
      const res = await post('https://openrouter.ai/api/v1/chat/completions', { model: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free', messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt(p) }] }, { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` });
      return (await res.json()).choices?.[0]?.message?.content;
  } },
  { name: 'pollinations', enabled: () => process.env.DISABLE_POLLINATIONS !== '1', run: async (p) => {
      const res = await post('https://text.pollinations.ai/openai', { model: 'openai', messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt(p) }] });
      return (await res.json()).choices?.[0]?.message?.content;
  } },
  { name: 'ollama', enabled: () => !!process.env.OLLAMA_URL, run: async (p) => {
      const res = await post(`${process.env.OLLAMA_URL.replace(/\/$/, '')}/api/generate`, { model: process.env.OLLAMA_MODEL || 'llama3.2', system: SYSTEM, prompt: prompt(p), stream: false }, {}, 20000);
      return (await res.json()).response;
  } },
];

export const providerStatus = () => [{ name: 'cache', enabled: true }, ...PROVIDERS.map((x) => ({ name: x.name, enabled: x.enabled() })), { name: 'template', enabled: true }];

export function template(p) {
  const top = p.reasons.slice(0, 3);
  const why = top.length ? top.map((r) => `${r.name.toLowerCase()} (${r.value})`).join(', ') : 'no SMART signal above its warning level';
  const act = { Replace: 'Schedule a replacement in the next maintenance window and migrate data first.', Watch: 'Keep the drive in service but re-score weekly and make sure a spare is available.', Healthy: 'No action needed; keep routine monitoring.' }[p.band];
  return `Risk score ${p.risk.toFixed(2)} places this drive in the "${p.band}" band. The evidence comes from ${why}. These counters tend to rise before a drive fails, but a model scoring 1 snapshot is not a certainty: some failures give no warning and some healthy drives show the same counts. ${act}`;
}

export async function explain(p) {
  const key = JSON.stringify([p.modelName, p.band, p.risk.toFixed(3), p.reasons.map((r) => [r.key, r.value])]);
  if (cache.has(key)) return { text: cache.get(key), provider: 'cache' };
  for (const pr of PROVIDERS) {
    if (!pr.enabled()) continue;
    try {
      const text = (await pr.run(p))?.trim();
      if (text && text.length > 40) {
        if (cache.size > 300) cache.delete(cache.keys().next().value);
        cache.set(key, text);
        return { text, provider: pr.name };
      }
    } catch { /* try the next provider */ }
  }
  return { text: template(p), provider: 'template' };
}
