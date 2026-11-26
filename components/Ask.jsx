'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Card } from './Ui.jsx';
import { aiContext } from '../lib/fleet.js';
import { download } from '../lib/format.js';

const SUGGEST = ['Which drive models are the most reliable?', 'Which models are the least reliable?', 'Which manufacturer has the lowest failure rate?', 'How old is my fleet and what does that mean?', 'How many drives should I replace?', 'Summarise the fleet for my manager'];

export default function Ask({ ctx }) {
  const { stats, meta, model } = ctx;
  const context = useMemo(() => aiContext(stats, meta, model), [stats, meta, model]);
  const [msgs, setMsgs] = useState([]), [q, setQ] = useState(''), [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs, busy]);

  async function send(text) {
    const question = (text ?? q).trim();
    if (!question || busy) return;
    setQ(''); setBusy(true);
    setMsgs((m) => [...m, { role: 'user', text: question }]);
    try {
      const res = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, context }) });
      if (!res.ok) throw new Error(String(res.status));
      const j = await res.json();
      setMsgs((m) => [...m, { role: 'ai', text: j.text, provider: j.provider }]);
    } catch { setMsgs((m) => [...m, { role: 'ai', text: 'I could not reach the answer service. Check your connection and try again.', provider: 'none' }]); }
    setBusy(false);
  }
  const md = () => '# LastSpin Q&A\n\n' + msgs.map((m) => (m.role === 'user' ? `**Q:** ${m.text}` : `**A** (${m.provider}): ${m.text}`)).join('\n\n') + '\n';
  return (
    <div className="grid c21" style={{ alignItems: 'start' }}>
      <Card title="Ask about your fleet" right={<button className="btn ghost sm" disabled={!msgs.length} onClick={() => download('lastspin_qa.md', md(), 'text/markdown')}>Download chat</button>}>
        <div className="chips">{SUGGEST.map((s) => <button key={s} className="chipbtn" onClick={() => send(s)} disabled={busy}>{s}</button>)}</div>
        <div className="chat" aria-live="polite">
          {!msgs.length && <p className="empty">Pick a question above or type your own, for example “which drive model should I buy next?”.</p>}
          {msgs.map((m, i) => <div key={i} className={'bubble ' + m.role}>{m.text}{m.provider && <small>answered by {m.provider}</small>}</div>)}
          {busy && <div className="bubble ai">Thinking…</div>}
          <div ref={end} />
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <input type="text" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Ask which drives are most reliable, oldest, riskiest…" style={{ flex: 1, minWidth: 200 }} maxLength={400} aria-label="Your question" />
          <button className="btn" onClick={() => send()} disabled={busy || !q.trim()}>Ask</button>
        </div>
      </Card>
      <Card title="What the AI sees">
        <p className="note" style={{ marginTop: 0 }}>Only aggregate statistics are sent: counts, yearly failure rates, ages and band totals per drive model and maker. No serial numbers. Answers come from the first available provider (Gemini, Groq, OpenRouter, Pollinations, Ollama) and fall back to a built-in analyst that reads the same numbers, so you always get an answer.</p>
        <pre style={{ maxHeight: 340 }}>{JSON.stringify({ fleet: context.fleet, bands: context.bands, topModels: context.byModel.slice(0, 3) }, null, 1)}</pre>
      </Card>
    </div>
  );
}
