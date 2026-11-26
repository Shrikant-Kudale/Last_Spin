'use client';
import { useState } from 'react';
import { Card } from './Ui.jsx';
import Checklist from './Checklist.jsx';
import { GLOSSARY, CHECKLISTS } from '../lib/content.js';
import { download } from '../lib/format.js';

export default function Learn() {
  const [q, setQ] = useState('');
  const items = GLOSSARY.filter(([t, d]) => (t + d).toLowerCase().includes(q.toLowerCase()));
  const md = '# LastSpin glossary\n\n' + GLOSSARY.map(([t, d]) => `**${t}**: ${d}`).join('\n\n') + '\n';
  const mdChecks = CHECKLISTS.map((c) => `## ${c.title}\n\n` + c.items.map((i) => `- [ ] ${i}`).join('\n')).join('\n\n') + '\n';
  return (
    <div className="grid c2" style={{ alignItems: 'start' }}>
      <Card title="Glossary" right={<button className="btn ghost sm" onClick={() => download('lastspin_glossary.md', md, 'text/markdown')}>Download</button>}>
        <input type="search" placeholder="Search terms" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: '100%' }} />
        <dl className="gloss">{items.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
        {!items.length && <p className="empty">No term matches “{q}”. Try a shorter word.</p>}
      </Card>
      <div>
        {CHECKLISTS.map((c) => <Card key={c.id} title={c.title}><Checklist list={c} /></Card>)}
        <button className="btn" onClick={() => download('lastspin_checklists.md', mdChecks, 'text/markdown')}>Download all checklists</button>
      </div>
    </div>
  );
}
