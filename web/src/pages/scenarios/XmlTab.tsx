import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Field } from '../../components/Field';
import { ApiFailure, send } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { Draft } from './useDraft';

/** In steps mode, the XML SIPp will run, kept up to date as the steps change. In XML mode, the XML itself. */
export function XmlTab({ draft }: { draft: Draft }) {
  return draft.draft.mode === 'steps' ? <Preview draft={draft} /> : <XmlEditor draft={draft} />;
}

function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

function Preview({ draft }: { draft: Draft }) {
  const { base } = useSession();
  const input = useSettled(JSON.stringify(draft.draft), 400);
  const preview = useQuery({
    queryKey: ['preview', input],
    queryFn: () => send<{ xml: string }>('PUT', `${base}/scenario_previews`, JSON.parse(input)),
    retry: false,
    placeholderData: (prev) => prev,
  });
  const xml = preview.data?.xml ?? '';
  const failed = preview.error instanceof ApiFailure && preview.error.status === 400;
  return (
    <section className="dp-card">
      <h3 className="dp-h">XML</h3>
      <p className="s sp-tight">
        The scenario each call runs. Audio shows as {'{{media:name}}'} and becomes the file's path
        for each run.
      </p>
      {failed && (
        <p className="err" role="alert">
          The steps have problems, so this is the last XML that worked. The Steps tab shows what to
          fix.
        </p>
      )}
      <pre className="sp-pre sp-xml txt-mono" aria-busy={preview.isFetching}>
        {xml}
      </pre>
      <div className="confirm sp-convert">
        <p>
          Need something the steps can't do? Edit this XML by hand instead. Once saved, the scenario
          stays as XML and the step editor no longer applies.
        </p>
        <button
          className="pb"
          type="button"
          disabled={!xml}
          onClick={() => draft.change({ mode: 'xml', xml })}
        >
          Convert
        </button>
      </div>
    </section>
  );
}

function XmlEditor({ draft }: { draft: Draft }) {
  const hint =
    "Refer to audio as {{media:name.wav}}. It becomes the path of that file, in the scenario's codec, for each run.";
  return (
    <section className="dp-card">
      <Field label="Scenario XML" name="xml" error={draft.error} hint={hint}>
        <textarea
          className="txt txt-mono sp-xml-edit"
          value={draft.draft.xml}
          onChange={(e) => draft.change({ xml: e.target.value })}
          spellCheck={false}
          rows={28}
        />
      </Field>
    </section>
  );
}
