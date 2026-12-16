import { Field } from '../../components/Field';
import type { Codec, Role } from '../../lib/types';
import type { Draft } from './useDraft';

/** Name, description, side and audio codec. */
export function DetailsTab({ draft }: { draft: Draft }) {
  const d = draft.draft;
  const e = draft.error;
  return (
    <section className="sheet page-form">
      <div className="sp-fields sp-sheet-body">
        <Field label="Name" name="name" error={e}>
          <input
            className="txt"
            value={d.name}
            maxLength={100}
            onChange={(ev) => draft.change({ name: ev.target.value })}
          />
        </Field>
        <Field
          label="Side"
          name="role"
          error={e}
          hint="Calling scenarios place calls; answering ones wait on a port"
        >
          <select
            className="txt"
            value={d.role}
            onChange={(ev) => draft.change({ role: ev.target.value as Role })}
          >
            <option value="uac">Calls out</option>
            <option value="uas">Answers calls</option>
          </select>
        </Field>
        <Field
          label="Audio codec"
          name="codec"
          error={e}
          hint="Offered in the SDP. WAV audio plays in this codec"
        >
          <select
            className="txt"
            value={d.codec}
            onChange={(ev) => draft.change({ codec: ev.target.value as Codec })}
          >
            <option value="pcma">A-law (PCMA)</option>
            <option value="pcmu">µ-law (PCMU)</option>
          </select>
        </Field>
        <Field label="Description" name="description" error={e} optional>
          <textarea
            className="txt"
            rows={3}
            maxLength={500}
            value={d.description}
            onChange={(ev) => draft.change({ description: ev.target.value })}
          />
        </Field>
      </div>
    </section>
  );
}
