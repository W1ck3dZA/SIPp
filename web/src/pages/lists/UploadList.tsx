import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileUp } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { ModalForm } from '../../components/Modal';
import { FormError, ModalField } from '../../components/ModalField';
import { ApiFailure, send } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { ListDetail } from '../../lib/types';

const MAX = 4 * 1024 * 1024;
const EXAMPLE = 'number,caller\n27820000001,27110000000\n27820000002,27110000000';
const HINT = 'Paste rows, or choose a CSV file. A column of numbers alone needs no names.';

type Replacing = { id: string; name: string };

/** Upload with PUT, or replace every row with POST. */
function useUpload(replacing: Replacing | undefined, done: (l: ListDetail) => void) {
  const { base } = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; csv: string }) =>
      replacing
        ? send<ListDetail>('POST', `${base}/lists/${replacing.id}`, body)
        : send<ListDetail>('PUT', `${base}/lists`, body),
    onSuccess: (l) => {
      void qc.invalidateQueries({ queryKey: ['lists'] });
      void qc.invalidateQueries({ queryKey: ['list', l.id] });
      done(l);
    },
  });
}

/** Upload a new list, or replace one: a CSV file or pasted rows, with column names on the first line. */
export function UploadList(p: {
  open: boolean;
  onClose: () => void;
  replacing?: Replacing;
  onDone?: (l: ListDetail) => void;
}) {
  const [name, setName] = useState(p.replacing?.name ?? '');
  const [csv, setCsv] = useState('');
  const save = useUpload(p.replacing, (l) => (p.onDone?.(l), p.onClose()));
  const e = save.error instanceof ApiFailure ? save.error : null;
  const [title, verb] = p.replacing
    ? [`Replace ${p.replacing.name}`, 'Replace']
    : ['Upload a list', 'Upload'];
  return (
    <ModalForm
      title={title}
      body="The first line names the columns. number, caller, username and password are used by runs; any column is [field0], [field1] and on in XML."
      open={p.open}
      onClose={p.onClose}
      onSubmit={() => save.mutate({ name, csv })}
      action={
        <button className="btn" disabled={save.isPending}>
          {save.isPending ? 'Saving' : verb}
        </button>
      }
    >
      <ModalField label="Name" error={e?.field('name')}>
        <input
          className="input"
          value={name}
          onChange={(ev) => setName(ev.target.value)}
          autoFocus
        />
      </ModalField>
      <CsvField
        value={csv}
        onChange={setCsv}
        error={e?.field('csv')}
        onFile={(fileName) => setName((n) => n || fileName.replace(/\.(csv|txt)$/i, ''))}
      />
      <FormError error={save.error} />
    </ModalForm>
  );
}

/** The rows as text, filled by pasting or from a chosen file. */
function CsvField(p: {
  value: string;
  onChange: (csv: string) => void;
  error?: string;
  onFile: (name: string) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const pick = async (ev: ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f) return;
    if (f.size > MAX) return setNote('That file is over 4 MB.');
    setNote(`${f.name} read.`);
    p.onChange(await f.text());
    p.onFile(f.name);
  };
  return (
    <>
      <label className="field">
        <span>Rows</span>
        <textarea
          className="input txt-mono sp-csv"
          value={p.value}
          onChange={(ev) => p.onChange(ev.target.value)}
          placeholder={EXAMPLE}
          spellCheck={false}
          rows={6}
        />
        <span className={p.error ? 'fld-h sp-ferr' : 'fld-h'}>{p.error || note || HINT}</span>
      </label>
      <input
        ref={file}
        type="file"
        accept=".csv,.txt,text/csv,text/plain"
        hidden
        onChange={(ev) => void pick(ev)}
      />
      <button
        className="btn o"
        type="button"
        onClick={() => file.current?.click()}
        title="Choose a CSV file"
      >
        <FileUp size={18} aria-hidden="true" /> Choose file
      </button>
    </>
  );
}
