import { useQuery } from '@tanstack/react-query';
import { ChartCard } from '../../components/charts/ChartCard';
import { Legend } from '../../components/charts/Legend';
import { LineChart, type Series } from '../../components/charts/LineChart';
import { clock } from '../../components/charts/scale';
import { get } from '../../lib/api';
import type { Point, Timeline } from '../../lib/quality';
import { useSession } from '../../lib/session';

const WAYS = [
  { key: 'caller_to_callee', name: 'Caller to callee', color: 'var(--s1)' },
  { key: 'callee_to_caller', name: 'Callee to caller', color: 'var(--s2)' },
] as const;

const seriesOf = (t: Timeline, pick: (p: Point) => number | null): Series[] =>
  WAYS.filter((w) => t[w.key].length).map((w) => ({
    name: w.name,
    color: w.color,
    values: t[w.key].map(pick),
  }));

/** The call's audio second by second, each way: jitter, and packets lost when there were any. */
export function CallTimeline({ runId, callId }: { runId: string; callId: string }) {
  const { base } = useSession();
  const t = useQuery({
    queryKey: ['timeline', runId, callId],
    queryFn: () => get<Timeline>(`${base}/runs/${runId}/calls/${callId}/timeline`),
    retry: false,
  });
  if (!t.data) return null; // the figures above already cover the call; the chart is extra
  const jitter = seriesOf(t.data, (p) => p.jitter_ms);
  const lost = seriesOf(t.data, (p) => (p.packets || p.lost ? p.lost : null));
  const anyLost = lost.some((s) => s.values.some((v) => v));
  const legend = <Legend items={jitter} />;
  const ms = (v: number) => `${v.toLocaleString('en-GB')} ms`;
  return (
    <div className="stack ch-call">
      <ChartCard title="Jitter over the call" sub={legend} table={<SecondsTable t={t.data} />}>
        <LineChart
          label={`Jitter each second over ${t.data.seconds} seconds, both ways`}
          series={jitter}
          format={ms}
          xLabel={clock}
          height={160}
        />
      </ChartCard>
      {anyLost ? (
        <ChartCard
          title="Packets lost over the call"
          sub={legend}
          table={<SecondsTable t={t.data} />}
        >
          <LineChart
            label="Packets lost each second, both ways"
            series={lost}
            format={(v) => v.toLocaleString('en-GB')}
            xLabel={clock}
            height={140}
          />
        </ChartCard>
      ) : (
        <p className="s sp-tight">No packets were lost in either direction.</p>
      )}
    </div>
  );
}

function SecondsTable({ t }: { t: Timeline }) {
  const cell = (p: Point | undefined) =>
    p && p.packets ? `${p.packets} sent, ${p.lost} lost, ${p.jitter_ms ?? 0} ms` : 'No audio';
  return (
    <table className="rtable sp-table">
      <thead>
        <tr>
          <th>Second</th>
          <th>Caller to callee</th>
          <th>Callee to caller</th>
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: t.seconds }, (_, s) => (
          <tr key={s}>
            <td className="rt-title" data-label="Second">
              {clock(s)}
            </td>
            <td data-label="Caller to callee">{cell(t.caller_to_callee[s])}</td>
            <td data-label="Callee to caller">{cell(t.callee_to_caller[s])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
