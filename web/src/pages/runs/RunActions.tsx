import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Square } from 'lucide-react';
import { Link } from 'react-router-dom';
import { explain, send } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { RunDetail } from '../../lib/types';

/** Only the next action: Stop while it is running, Run again once it has ended. */
export function RunActions({ run }: { run: RunDetail }) {
  const { base } = useSession();
  const qc = useQueryClient();
  const stop = useMutation({
    mutationFn: () => send('PUT', `${base}/runs/${run.id}/stops`),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['run', run.id] }),
  });
  if (run.status === 'running') {
    return (
      <div className="dp-actions">
        {stop.error && (
          <span className="sp-act-err" role="alert">
            {explain(stop.error)}
          </span>
        )}
        <button
          className="pb pb-stop"
          type="button"
          onClick={() => stop.mutate()}
          disabled={stop.isPending}
          title="Stop placing calls and end once the calls in progress finish"
        >
          <Square size={16} aria-hidden="true" /> {stop.isPending ? 'Stopping' : 'Stop'}
        </button>
      </div>
    );
  }
  if (run.status === 'stopping')
    return (
      <div className="dp-actions">
        <span className="s" role="status">
          Finishing the calls in progress
        </span>
      </div>
    );
  return (
    <div className="dp-actions">
      <Link
        className="pb"
        to={`/runs/new?again=${run.id}`}
        title="Start a new run with the same scenario and settings"
      >
        <RotateCcw size={16} aria-hidden="true" /> Again
      </Link>
    </div>
  );
}
