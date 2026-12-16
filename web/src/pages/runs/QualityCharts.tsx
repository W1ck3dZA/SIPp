import { Link, useSearchParams } from 'react-router-dom';
import { ChartCard } from '../../components/charts/ChartCard';
import { DotPlot, type Dot } from '../../components/charts/DotPlot';
import { clock } from '../../components/charts/scale';
import { timeOfDay } from '../../lib/format';
import { GRADES, gradeOf, mosText, msText, pctText } from '../../lib/grade';
import type { Grade, QualityCall, QualityList } from '../../lib/quality';

const ORDER: Grade[] = ['good', 'fair', 'poor', 'bad'];
const scored = (q: QualityList) =>
  q.calls.filter((c): c is QualityCall & { mos: number } => c.mos !== null);

function dots(q: QualityList): Dot[] {
  const calls = scored(q);
  const t0 = Math.min(...calls.map((c) => Date.parse(c.started)));
  return calls.map((c) => ({
    id: c.id,
    x: (Date.parse(c.started) - t0) / 1000,
    y: c.mos,
    title: `Call at ${timeOfDay(c.started)}`,
    rows: [
      { value: mosText(c.mos), label: 'worse way' },
      { value: mosText(c.caller_to_callee.mos), label: 'caller to callee' },
      { value: mosText(c.callee_to_caller.mos), label: 'callee to caller' },
    ],
  }));
}

/** Every call's MOS (its worse direction) over the run, with the line where people start to notice. */
export function MosChart({ q }: { q: QualityList }) {
  const [, setParams] = useSearchParams();
  const open = (id: string) => setParams({ tab: 'calls', call: id });
  const list = dots(q);
  return (
    <ChartCard
      wide
      title="MOS per call"
      sub="Each dot is a call, placed by when it started and scored by its worse direction. Choose one to open it."
      table={<CallTable calls={scored(q)} />}
    >
      <DotPlot
        label={`MOS of ${list.length} calls over the run, from ${q.mos_min} to ${Math.max(...list.map((d) => d.y))}`}
        dots={list}
        xLabel={clock}
        onPick={open}
        y={{
          min: 1,
          max: 4.5,
          ticks: [1, 2, 3, 4],
          line: { at: 3.6, label: 'People notice below 3.6' },
        }}
      />
    </ChartCard>
  );
}

/** How many calls fall in each grade, as bars labelled with their counts. */
export function GradeChart({ q }: { q: QualityList }) {
  const total = Math.max(1, q.with_audio);
  const top = Math.max(1, ...ORDER.map((g) => q.grades[g]));
  const rows = ORDER.map((g) => ({
    g,
    n: q.grades[g],
    pct: Math.round((100 * q.grades[g]) / total),
  }));
  const table = (
    <table className="rtable sp-table">
      <thead>
        <tr>
          <th>Grade</th>
          <th>MOS</th>
          <th className="num">Calls</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.g}>
            <td className="rt-title" data-label="Grade">
              {GRADES[r.g].word}
            </td>
            <td data-label="MOS">{GRADES[r.g].range}</td>
            <td className="num" data-label="Calls">
              {r.n.toLocaleString('en-GB')} ({r.pct}%)
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <ChartCard
      title="Calls by grade"
      sub={`${q.with_audio.toLocaleString('en-GB')} calls with audio, by their worse direction.`}
      table={table}
    >
      <ul className="ch-bars">
        {rows.map((r) => (
          <li key={r.g}>
            <span className="ch-bar-l">
              {GRADES[r.g].word} <span className="s">{GRADES[r.g].range}</span>
            </span>
            <span className="ch-bar-t">
              <i style={{ width: `${(100 * r.n) / top}%` }} aria-hidden="true" />
              <b>
                {r.n.toLocaleString('en-GB')} · {r.pct}%
              </b>
            </span>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

/** The ten lowest-scoring calls, each a link to its page. */
export function LowestCalls({ q }: { q: QualityList }) {
  const worst = [...scored(q)].sort((a, b) => a.mos - b.mos).slice(0, 10);
  return (
    <section className="dp-card">
      <h3 className="dp-h">Lowest scores</h3>
      <CallTable calls={worst} />
    </section>
  );
}

function CallTable({ calls }: { calls: (QualityCall & { mos: number })[] }) {
  const loss = (c: QualityCall) =>
    Math.max(c.caller_to_callee.loss_pct ?? 0, c.callee_to_caller.loss_pct ?? 0);
  const jitter = (c: QualityCall) =>
    Math.max(c.caller_to_callee.jitter_avg_ms ?? 0, c.callee_to_caller.jitter_avg_ms ?? 0);
  return (
    <table className="rtable sp-table">
      <thead>
        <tr>
          <th>Call</th>
          <th>MOS</th>
          <th className="num">Loss</th>
          <th className="num">Jitter</th>
        </tr>
      </thead>
      <tbody>
        {calls.map((c) => (
          <tr key={c.id}>
            <td className="rt-title" data-label="Call">
              <Link to={`?tab=calls&call=${c.id}`}>{timeOfDay(c.started)}</Link>
            </td>
            <td data-label="MOS">
              <span className={`st-pill ${GRADES[gradeOf(c.mos)].st}`}>{mosText(c.mos)}</span>
            </td>
            <td className="num" data-label="Loss">
              {pctText(loss(c))}
            </td>
            <td className="num" data-label="Jitter">
              {msText(jitter(c))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
