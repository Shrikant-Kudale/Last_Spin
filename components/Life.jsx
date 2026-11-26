'use client';
import { Card, Kpi, Chip } from './Ui.jsx';
import { Bars, LineChart, Donut, PALETTE } from './Charts.jsx';
import { download, toCSV, pct, num } from '../lib/format.js';

export default function Life({ ctx }) {
  const { stats: s } = ctx;
  const yMax = Math.max(1, ...s.ages.filter((a) => a.n).map((a) => a.hi * 100)) * 1.1;
  const live = s.ages.filter((a) => a.n >= 30);
  const csv = () => download('lastspin_age_profile.csv', toCSV(s.ages.map((a) => ({ age_years: a.label, drives: a.n, failures: a.fails, afr: a.afr.toFixed(5), afr_low: a.lo.toFixed(5), afr_high: a.hi.toFixed(5) })), ['age_years', 'drives', 'failures', 'afr', 'afr_low', 'afr_high']), 'text/csv');
  return (
    <>
      <div className="grid kpis">
        <Kpi label="Total drive life used" value={`${num(s.totalYears)} yrs`} sub={`${num(s.totalYears * 8760)} power-on hours`} />
        <Kpi label="Average age" value={`${s.avgYears.toFixed(1)} yrs`} sub={`median ${s.medianYears.toFixed(1)} yrs`} />
        <Kpi label="Oldest drive" value={`${s.maxYears.toFixed(1)} yrs`} sub="by power-on hours" tone="warn" />
        <Kpi label="In wear-out stage" value={pct(s.share4, 1)} sub="4 years or older" tone={s.share4 > 0.4 ? 'bad' : ''} />
      </div>
      <div className="grid c2">
        <Card title="Failure rate by age (bathtub curve)" right={<button className="btn ghost sm" onClick={csv}>Download CSV</button>}>
          <LineChart height={300} xMin={0} xMax={7} yMin={0} yMax={yMax} xLabel="drive age (years)" yLabel="failure rate per year (%)"
            series={[
              { name: 'Estimated failure rate', color: 'var(--bad)', points: live.map((a) => [a.mid, a.afr * 100]) },
              { name: '95% interval, upper', color: 'var(--c-gray)', thin: true, dash: '4 4', points: live.map((a) => [a.mid, a.hi * 100]) },
              { name: '95% interval, lower', color: 'var(--c-gray)', thin: true, dash: '4 4', points: live.map((a) => [a.mid, a.lo * 100]), hideLegend: true },
            ]} />
          <p className="note">Age bands with fewer than 30 drives are left off. A wide interval means the estimate is uncertain.{ctx.meta?.synthetic ? ' Demo data is synthetic and enriched with failures, so the level is inflated.' : ''}</p>
        </Card>
        <Card title="Life stages">
          <Donut center={`${s.avgYears.toFixed(1)}y`} sub="average age" data={s.stages.map((x, i) => ({ label: x.label, value: x.n, color: ['var(--c1)', 'var(--c6)', 'var(--c4)'][i] }))} />
          <p className="note">Burn-in, useful life and wear-out are a rule of thumb for grouping drives, not a promise about any single drive.</p>
        </Card>
      </div>
      <div className="grid c2" style={{ marginTop: 16 }}>
        <Card title="Drives by age">
          <Bars data={s.ages.map((a, i) => ({ label: `${a.label} yrs`, value: a.n, color: PALETTE[i % 6] }))} format={num} />
        </Card>
        <Card title="Drive-years accumulated by model">
          <Bars data={[...s.byModel].sort((a, b) => b.years - a.years).map((m) => ({ label: m.name, value: m.years }))} format={(v) => `${num(v)} yrs`} />
        </Card>
      </div>
      <Card title="Age profile table">
        <div className="tablewrap"><table>
          <thead><tr><th className="l">Age (years)</th><th>Drives</th><th>Failures</th><th>Failure rate / year</th><th>95% interval</th><th className="l">Confidence</th></tr></thead>
          <tbody>{s.ages.map((a) => (
            <tr key={a.label}><td className="l">{a.label}</td><td>{num(a.n)}</td><td>{a.fails}</td><td>{a.n ? pct(a.afr, 2) : '–'}</td><td>{a.n ? `${pct(a.lo, 2)} to ${pct(a.hi, 2)}` : '–'}</td>
              <td className="l">{a.n >= 300 ? <Chip tone="ok">Solid</Chip> : a.n >= 30 ? <Chip tone="warn">Rough</Chip> : <Chip tone="bad">Too few</Chip>}</td></tr>
          ))}</tbody>
        </table></div>
      </Card>
    </>
  );
}
