const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2));

export function LineChart({ series, height = 280, xMin = 0, xMax = 1, yMin = 0, yMax = 1, diag, xLabel, yLabel }) {
  const W = 640, L = 50, R = 12, T = 10, B = 40;
  const sx = (x) => L + ((x - xMin) / (xMax - xMin || 1)) * (W - L - R);
  const sy = (y) => height - B - ((y - yMin) / (yMax - yMin || 1)) * (height - B - T);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} className="chart" role="img" aria-label={`${yLabel || 'y'} versus ${xLabel || 'x'}`}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = yMin + t * (yMax - yMin), x = xMin + t * (xMax - xMin);
          return (
            <g key={t}>
              <line x1={L} x2={W - R} y1={sy(y)} y2={sy(y)} className="grid" />
              <text x={L - 6} y={sy(y) + 4} textAnchor="end" className="tick">{fmt(+y.toFixed(2))}</text>
              <text x={sx(x)} y={height - B + 15} textAnchor="middle" className="tick">{fmt(+x.toFixed(2))}</text>
            </g>
          );
        })}
        {diag && <line x1={sx(xMin)} y1={sy(yMin)} x2={sx(xMax)} y2={sy(yMax)} className="diag" />}
        {series.map((s) => (
          <polyline key={s.name} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinejoin="round" points={s.points.map((p) => `${sx(p[0])},${sy(p[1])}`).join(' ')} />
        ))}
        {xLabel && <text x={(L + W - R) / 2} y={height - 6} textAnchor="middle" className="axl">{xLabel}</text>}
        {yLabel && <text transform={`translate(12 ${(T + height - B) / 2}) rotate(-90)`} textAnchor="middle" className="axl">{yLabel}</text>}
      </svg>
      <div className="legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}</div>
    </div>
  );
}

export function Bars({ data, format = (v) => v, max }) {
  const m = max ?? Math.max(...data.map((d) => d.value), 1e-9);
  return (
    <div className="bars">
      {data.map((d) => (
        <div key={d.label} className="barrow">
          <span title={d.label} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.label}</span>
          <div className="track"><i style={{ width: `${Math.min(100, (d.value / m) * 100)}%`, background: d.color }} /></div>
          <em>{format(d.value)}</em>
        </div>
      ))}
    </div>
  );
}

// Vertical grouped bars; log1p scale keeps rare failures visible next to thousands of healthy drives.
export function GroupedBars({ labels, series, height = 250, log = true }) {
  const W = 640, L = 40, B = 34, T = 8, f = (v) => (log ? Math.log1p(v) : v);
  const M = Math.max(...series.flatMap((s) => s.values.map(f)), 1);
  const gw = (W - L - 8) / labels.length, bw = (gw * 0.8) / series.length;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} className="chart" role="img" aria-label="Distribution">
        <line x1={L} x2={W - 8} y1={height - B} y2={height - B} className="grid" />
        {labels.map((lb, i) => (
          <g key={lb}>
            {series.map((s, k) => {
              const h = (f(s.values[i]) / M) * (height - B - T);
              return <rect key={s.name} x={L + i * gw + gw * 0.1 + k * bw} y={height - B - h} width={bw - 1} height={h} fill={s.color} rx="2"><title>{`${s.name}: ${s.values[i]}`}</title></rect>;
            })}
            <text x={L + i * gw + gw / 2} y={height - B + 15} textAnchor="middle" className="tick">{lb}</text>
          </g>
        ))}
        <text x={W / 2} y={height - 4} textAnchor="middle" className="axl">risk score{log ? ' (count on log scale)' : ''}</text>
      </svg>
      <div className="legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}</div>
    </div>
  );
}
