// Animated hard drive. Spin period grows with risk: a sicker drive turns slower ("last spin").
export default function HardDrive({ risk = 0.03, size = 220, label = 'LastSpin' }) {
  const r = Math.max(0, Math.min(1, risk));
  const dur = (1.1 + r * 7).toFixed(2);
  const state = r >= 0.5 ? 'bad' : r >= 0.25 ? 'warn' : 'ok';
  return (
    <svg viewBox="0 0 240 240" width={size} height={size} className={'hdd ' + state} role="img" aria-label={`Hard drive, status ${state}`}>
      <rect x="6" y="6" width="228" height="228" rx="22" className="hdd-case" />
      {[[22, 22], [218, 22], [22, 218], [218, 218]].map(([x, y]) => <circle key={x + '-' + y} cx={x} cy={y} r="4" className="hdd-screw" />)}
      <circle cx="116" cy="124" r="90" className="hdd-plate" />
      <g className="spin" style={{ animationDuration: `${dur}s`, transformOrigin: '116px 124px' }}>
        {[80, 64, 48, 32].map((rr) => <circle key={rr} cx="116" cy="124" r={rr} className="hdd-ring" />)}
        <path d="M116 124 L116 34 A90 90 0 0 1 179.6 60.4 Z" className="hdd-sheen" />
        <path d="M116 124 L116 214 A90 90 0 0 1 52.4 187.6 Z" className="hdd-sheen" />
      </g>
      <circle cx="116" cy="124" r="14" className="hdd-hub" />
      <circle cx="116" cy="124" r="4" className="hdd-pin" />
      <g className="sway" style={{ transformOrigin: '210px 206px' }}>
        <path d="M210 206 L142 126" className="hdd-arm" />
        <rect x="132" y="116" width="16" height="9" rx="3" transform="rotate(48 140 120)" className="hdd-hub" />
      </g>
      <circle cx="210" cy="206" r="8" className="hdd-pivot" />
      <circle cx="30" cy="214" r="4.5" className="hdd-led" />
      <text x="42" y="218" className="hdd-label">{label}</text>
    </svg>
  );
}
