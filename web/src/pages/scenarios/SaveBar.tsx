import { explain } from '../../lib/api';
import type { Draft } from './useDraft';

/** Shown only while there are unsaved changes. Save checks everything and points at what needs fixing. */
export function SaveBar({ draft }: { draft: Draft }) {
  if (!draft.dirty && !draft.save.isSuccess) return null;
  if (!draft.dirty)
    return (
      <div className="savebar done" role="status">
        Saved
      </div>
    );
  const problem = draft.save.error ? explain(draft.save.error) : 'Unsaved changes';
  return (
    <div className="savebar" role="region" aria-label="Unsaved changes">
      <span className="sp-grow" role={draft.save.error ? 'alert' : undefined}>
        {problem}
      </span>
      <button className="pb" type="button" onClick={draft.discard}>
        Discard
      </button>
      <button
        className="pb pb-go"
        type="button"
        onClick={() => draft.save.mutate()}
        disabled={draft.save.isPending}
      >
        {draft.save.isPending ? 'Saving' : 'Save'}
      </button>
    </div>
  );
}
