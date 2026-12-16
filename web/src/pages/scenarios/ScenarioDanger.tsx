import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { explain, send } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { Scenario } from '../../lib/types';
import { HoldButton } from '../../ui/HoldButton';

/** Deleting sits at the foot of the page, held to confirm. Past runs keep the scenario's name. */
export function ScenarioDanger({ scenario }: { scenario: Scenario }) {
  const { base } = useSession();
  const go = useNavigate();
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: () => send('DELETE', `${base}/scenarios/${scenario.id}`),
    onSuccess: () => (
      void qc.invalidateQueries({ queryKey: ['scenarios'] }),
      go('/scenarios', { replace: true })
    ),
  });
  return (
    <section className="dp-card dp-danger sp-danger">
      <div className="sp-grow">
        <h3 className="dp-h">Delete this scenario</h3>
        <p className="s sp-tight">
          Past runs keep their results and the scenario's name. This can't be undone.
        </p>
        {remove.error && (
          <p className="err" role="alert">
            {explain(remove.error)}
          </p>
        )}
      </div>
      <span title="Hold to delete">
        <HoldButton
          iconOnly
          aria-label={`Hold to delete ${scenario.name}`}
          onHold={() => remove.mutate()}
        />
      </span>
    </section>
  );
}
