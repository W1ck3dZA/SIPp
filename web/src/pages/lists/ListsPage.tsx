import { useQuery } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loading } from '../../components/Loading';
import { cols } from '../../lib/cols';
import { get } from '../../lib/api';
import { when } from '../../lib/format';
import { useSession } from '../../lib/session';
import type { CallList } from '../../lib/types';
import { UploadList } from './UploadList';

const COLS = cols({
  all: 'minmax(180px, 2fr) minmax(160px, 2fr) 100px 150px',
  md: 'minmax(0, 1fr) 90px',
});

/** Lists give each call of a run its own values: numbers to dial, callers, or logins to register. */
export function ListsPage() {
  const { base } = useSession();
  const go = useNavigate();
  const [uploading, setUploading] = useState(false);
  const list = useQuery({ queryKey: ['lists'], queryFn: () => get<CallList[]>(`${base}/lists`) });
  return (
    <div className="adm">
      <div className="adm-bar">
        <p className="adm-lede sp-grow">
          A run uses one row per call, in order or at random. Columns named number, caller, username
          and password fill those in; every column is also there for XML scenarios as [field0] and
          on.
        </p>
        <button
          className="pb pb-go"
          type="button"
          onClick={() => setUploading(true)}
          title="Upload a list"
        >
          <Upload size={18} aria-hidden="true" /> Upload
        </button>
      </div>
      {list.isPending || list.error ? (
        <Loading error={list.error} retry={() => void list.refetch()} />
      ) : (
        <Lists rows={list.data} />
      )}
      {uploading && (
        <UploadList open onClose={() => setUploading(false)} onDone={(l) => go(`/lists/${l.id}`)} />
      )}
    </div>
  );
}

function Lists({ rows }: { rows: CallList[] }) {
  return (
    <div className="ledger" style={COLS}>
      <div className="lg-row lg-head">
        <span>List</span>
        <span className="lg-hide-md">Columns</span>
        <span>Rows</span>
        <span className="lg-hide-md">Changed</span>
      </div>
      {rows.length === 0 && (
        <p className="lg-empty">No lists yet. Upload numbers or logins as CSV.</p>
      )}
      {rows.map((l) => (
        <Link className="lg-row lg-item" key={l.id} to={`/lists/${l.id}`}>
          <div className="lg-main">
            <span className="sp-name">{l.name}</span>
            <span className="lg-sub txt-mono">{l.columns.join(', ')}</span>
          </div>
          <span className="lg-hide-md txt-mono sp-break">{l.columns.join(', ')}</span>
          <span>{l.row_count.toLocaleString('en-GB')}</span>
          <span className="lg-x lg-hide-md" data-label="Changed">
            {when(l.updated)}
          </span>
        </Link>
      ))}
    </div>
  );
}
