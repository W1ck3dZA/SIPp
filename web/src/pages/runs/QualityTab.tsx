import { useQuery } from '@tanstack/react-query';
import { Loading } from '../../components/Loading';
import { ApiFailure, get } from '../../lib/api';
import { msText, pctText } from '../../lib/grade';
import type { QualityList } from '../../lib/quality';
import { useSession } from '../../lib/session';
import { isLive } from '../../lib/status';
import type { RunDetail } from '../../lib/types';
import { GradeChart, LowestCalls, MosChart } from './QualityCharts';

/** Call quality across the run: headline figures, every call's MOS over time, calls by grade, the worst calls. */
export function QualityTab({ run }: { run: RunDetail }) {
  const { base } = useSession();
  const q = useQuery({
    queryKey: ['quality', run.id],
    queryFn: () => get<QualityList>(`${base}/runs/${run.id}/quality`),
    refetchInterval: isLive(run.status) ? 5000 : false,
    placeholderData: (prev) => prev,
  });
  if (q.isPending || q.error) {
    const down = q.error instanceof ApiFailure && q.error.status === 503;
    if (down)
      return (
        <section className="dp-card" role="status">
          <p className="s sp-tight">
            Could not read the call recordings. Use Refresh to try again.
          </p>
        </section>
      );
    return <Loading error={q.error} retry={() => void q.refetch()} />;
  }
  const data = q.data;
  if (data.captured === 0)
    return (
      <section className="dp-card">
        <p className="s sp-tight">
          No calls recorded yet. Recordings appear about a minute after a call ends.
        </p>
      </section>
    );
  return (
    <div className={`stack${q.isFetching ? ' ch-busy' : ''}`}>
      <Figures q={data} calls={run.call_count} />
      <div className="dp-grid">
        <MosChart q={data} />
        <GradeChart q={data} />
        <LowestCalls q={data} />
      </div>
    </div>
  );
}

function Figures({ q, calls }: { q: QualityList; calls: number }) {
  const figs = [
    {
      label: 'Recorded',
      value: q.captured.toLocaleString('en-GB'),
      sub: `of ${calls.toLocaleString('en-GB')} calls`,
    },
    {
      label: 'Average MOS',
      value: q.mos_avg === null ? 'No audio' : q.mos_avg.toFixed(2),
      sub: q.mos_min === null ? 'No audio yet' : `Lowest ${q.mos_min.toFixed(1)}`,
    },
    { label: 'Packet loss', value: pctText(q.loss_pct), sub: 'Both ways, every call' },
    { label: 'Jitter', value: msText(q.jitter_avg_ms), sub: 'Average, both ways' },
  ];
  return (
    <div className="dp-kpis">
      {figs.map((f) => (
        <div key={f.label} className="dp-kpi">
          <p className="cap">{f.label}</p>
          <span className="dp-kpi-n">{f.value}</span>
          <span className="dp-kpi-s">{f.sub}</span>
        </div>
      ))}
    </div>
  );
}
