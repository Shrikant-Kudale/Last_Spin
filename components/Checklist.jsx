'use client';
import { useEffect, useState } from 'react';

export default function Checklist({ list }) {
  const key = 'lastspin.check.' + list.id;
  const [done, setDone] = useState({});
  useEffect(() => { try { setDone(JSON.parse(localStorage.getItem(key) || '{}')); } catch {} }, [key]);
  const toggle = (i) => {
    const n = { ...done, [i]: !done[i] };
    setDone(n);
    try { localStorage.setItem(key, JSON.stringify(n)); } catch {}
  };
  const count = list.items.filter((_, i) => done[i]).length;
  return (
    <div>
      <p className="note" style={{ marginTop: 0 }}>{count} of {list.items.length} done</p>
      {list.items.map((t, i) => (
        <label key={i} className={'check' + (done[i] ? ' done' : '')}>
          <input type="checkbox" checked={!!done[i]} onChange={() => toggle(i)} /><span>{t}</span>
        </label>
      ))}
    </div>
  );
}
