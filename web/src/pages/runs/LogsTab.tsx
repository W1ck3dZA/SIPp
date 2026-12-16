import { useQuery } from '@tanstack/react-query';
import { Loading } from '../../components/Loading';
import { get } from '../../lib/api';
import { useSession } from '../../lib/session';
import { isLive } from '../../lib/status';
import type { RunDetail, RunLogs } from '../../lib/types';

/** SIPp's own output and error log (the last 64 KB of each), and the scenario XML it ran. */
export function LogsTab({ run }: { run: RunDetail }) {
  const { base } = useSession();
  const logs = useQuery({
    queryKey: ['logs', run.id],
    queryFn: () => get<RunLogs>(`${base}/runs/${run.id}/logs`),
    refetchInterval: isLive(run.status) ? 3000 : false,
  });
  if (logs.isPending || logs.error)
    return <Loading error={logs.error} retry={() => void logs.refetch()} />;
  return (
    <div className="stack">
      <Log title="Errors" text={logs.data.errors} empty="SIPp logged no errors." />
      <Log title="Output" text={logs.data.output} empty="No output yet." />
      <Log title="Scenario" text={logs.data.scenario} empty="No scenario file." />
    </div>
  );
}

function Log({ title, text, empty }: { title: string; text: string; empty: string }) {
  return (
    <section className="dp-card">
      <h3 className="dp-h">{title}</h3>
      {text.trim() ? (
        <pre className="sp-pre sp-log txt-mono">{text}</pre>
      ) : (
        <p className="s sp-tight">{empty}</p>
      )}
    </section>
  );
}
