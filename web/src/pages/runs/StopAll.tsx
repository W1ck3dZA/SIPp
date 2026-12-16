import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { send } from '../../lib/api';
import { useSession } from '../../lib/session';

/** Admins only: stop every live run, after saying what that does. */
export function StopAll() {
  const { base } = useSession();
  const qc = useQueryClient();
  const [asking, setAsking] = useState(false);
  const stop = useMutation({
    mutationFn: () => send<{ stopping: number }>('PUT', `${base}/runs/stops`),
    onSuccess: () => {
      setAsking(false);
      void qc.invalidateQueries({ queryKey: ['runs'] });
    },
  });
  if (!asking) {
    return (
      <button
        className="pb"
        type="button"
        onClick={() => setAsking(true)}
        title="Stop every live run"
      >
        Stop all
      </button>
    );
  }
  return (
    <div className="confirm danger sp-inline-confirm" role="group" aria-label="Stop every run">
      <p>Every live run stops placing calls and ends once the calls in progress finish.</p>
      <div className="confirm-act">
        <button
          className="pb pb-stop"
          type="button"
          disabled={stop.isPending}
          onClick={() => stop.mutate()}
        >
          {stop.isPending ? 'Stopping' : 'Stop'}
        </button>
        <button className="pb" type="button" onClick={() => setAsking(false)}>
          Keep
        </button>
      </div>
    </div>
  );
}
