export const Card = ({ title, right, children }) => (
  <section className="card">
    {(title || right) && (<header><h3>{title}</h3><div className="row">{right}</div></header>)}
    {children}
  </section>
);
export const Kpi = ({ label, value, sub, tone }) => (
  <div className={'kpi ' + (tone || '')}><span>{label}</span><b>{value}</b>{sub && <small>{sub}</small>}</div>
);
export const Chip = ({ tone = 'info', children }) => <span className={'chip ' + tone}>{children}</span>;
export const bandTone = { Replace: 'bad', Watch: 'warn', Healthy: 'ok' };
export const Meter = ({ value, tone }) => (
  <div className={'meter ' + (tone || '')}><i style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }} /></div>
);
