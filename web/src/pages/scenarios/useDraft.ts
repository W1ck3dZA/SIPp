import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiFailure, send } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { Scenario, ScenarioInput } from '../../lib/types';

const inputOf = (s: Scenario): ScenarioInput => ({
  name: s.name,
  role: s.role,
  description: s.description,
  mode: s.mode,
  codec: s.codec,
  steps: s.steps,
  xml: s.xml,
});

/** The scenario being edited: changes stay local until Save replaces the whole scenario (POST). */
export function useDraft(scenario: Scenario) {
  const { base } = useSession();
  const qc = useQueryClient();
  const [saved, setSaved] = useState(() => inputOf(scenario));
  const [draft, setDraft] = useState(saved);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const save = useMutation({
    mutationFn: () => send<Scenario>('POST', `${base}/scenarios/${scenario.id}`, draft),
    onSuccess: (s) => {
      const next = inputOf(s);
      setSaved(next);
      setDraft(next);
      qc.setQueryData(['scenario', s.id], s);
      void qc.invalidateQueries({ queryKey: ['scenarios'] });
    },
  });
  const change = (patch: Partial<ScenarioInput>) => setDraft((d) => ({ ...d, ...patch }));
  const discard = () => (setDraft(saved), save.reset());
  return {
    draft,
    dirty,
    change,
    discard,
    save,
    error: save.error instanceof ApiFailure ? save.error : null,
  };
}

export type Draft = ReturnType<typeof useDraft>;
