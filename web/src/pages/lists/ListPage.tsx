import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Upload } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Loading } from '../../components/Loading';
import { explain, get, send } from '../../lib/api';
import { when } from '../../lib/format';
import { useSession } from '../../lib/session';
import type { ListDetail } from '../../lib/types';
import { HoldButton } from '../../ui/HoldButton';
import { fills, sentence } from '../runs/LoginFields';
import { UploadList } from './UploadList';

/** One list: what its columns fill in, its first rows, and Replace and Delete. */
export function ListPage() {
  const { id = '' } = useParams();
  const { base } = useSession();
  const list = useQuery({
    queryKey: ['list', id],
    queryFn: () => get<ListDetail>(`${base}/lists/${id}`),
  });
  if (list.isPending || list.error)
    return <Loading error={list.error} retry={() => void list.refetch()} />;
  return <ListView list={list.data} />;
}

function ListView({ list }: { list: ListDetail }) {
  const [replacing, setReplacing] = useState(false);
  const filled = fills(list.columns);
  return (
    <div className="dp">
      <Link className="dp-back" to="/lists">
        <ArrowLeft size={16} aria-hidden="true" /> Lists
      </Link>
      <div className="dp-hd">
        <div className="sp-grow">
          <h2 className="dp-title">{list.name}</h2>
          <p className="dp-sub">
            {list.row_count.toLocaleString('en-GB')} rows · {when(list.updated)} ·{' '}
            {filled.length
              ? `Gives each call ${sentence(filled)}`
              : 'Used in XML as [field0] and on'}
          </p>
        </div>
        <button
          className="pb"
          type="button"
          onClick={() => setReplacing(true)}
          title={`Replace ${list.name}`}
        >
          <Upload size={18} aria-hidden="true" /> Replace
        </button>
      </div>
      <Preview list={list} />
      <Danger list={list} />
      {replacing && <UploadList open replacing={list} onClose={() => setReplacing(false)} />}
    </div>
  );
}

function Preview({ list }: { list: ListDetail }) {
  return (
    <section className="dp-card">
      <h3 className="dp-h">First rows</h3>
      <p className="s sp-tight">
        {list.row_count > list.preview.length
          ? `The first ${list.preview.length} of ${list.row_count.toLocaleString('en-GB')}.`
          : 'Every row.'}{' '}
        Passwords show only their last characters.
      </p>
      <table className="rtable sp-table">
        <thead>
          <tr>
            <th>Row</th>
            {list.columns.map((c, i) => (
              <th key={c}>
                {c} <span className="txt-mono sp-field-tag">[field{i}]</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.preview.map((row, r) => (
            <tr key={r}>
              <td data-label="Row">{r + 1}</td>
              {row.map((cell, i) => (
                <td key={i} className="txt-mono sp-break" data-label={list.columns[i]}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Danger({ list }: { list: ListDetail }) {
  const { base } = useSession();
  const qc = useQueryClient();
  const go = useNavigate();
  const remove = useMutation({
    mutationFn: () => send('DELETE', `${base}/lists/${list.id}`),
    onSuccess: () => (
      void qc.invalidateQueries({ queryKey: ['lists'] }),
      go('/lists', { replace: true })
    ),
  });
  return (
    <section className="dp-card dp-danger sp-danger">
      <div className="sp-grow">
        <h3 className="dp-h">Delete this list</h3>
        <p className="s sp-tight">
          Past runs keep its name; running them again needs another list. This can't be undone.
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
          aria-label={`Hold to delete ${list.name}`}
          onHold={() => remove.mutate()}
        />
      </span>
    </section>
  );
}
