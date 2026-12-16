import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loading } from '../../components/Loading';
import { ApiFailure, explain, get, send } from '../../lib/api';
import { bytes, when } from '../../lib/format';
import { useSession } from '../../lib/session';
import type { Media } from '../../lib/types';
import { HoldButton } from '../../ui/HoldButton';
import { Upload } from './Upload';
import { cols } from '../../lib/cols';

const COLS = cols({
  all: 'minmax(200px, 2fr) 100px 110px 150px 56px',
  md: 'minmax(0, 1fr) 100px 56px',
});

/** Audio scenarios can play: WAV files (converted to G.711 on upload) and RTP captures (pcap). */
export function MediaPage() {
  const { base } = useSession();
  const list = useQuery({ queryKey: ['media'], queryFn: () => get<Media[]>(`${base}/media`) });
  return (
    <div className="adm">
      <p className="adm-lede">
        WAV files are converted to 8 kHz mono A-law and µ-law on upload, so a scenario plays them in
        whichever codec it offers. Pcap files play exactly as captured.
      </p>
      <Upload />
      {list.isPending || list.error ? (
        <Loading error={list.error} retry={() => void list.refetch()} />
      ) : (
        <MediaLedger rows={list.data} />
      )}
    </div>
  );
}

function MediaLedger({ rows }: { rows: Media[] }) {
  const { base } = useSession();
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: (id: string) => send('DELETE', `${base}/media/${id}`),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['media'] }),
  });
  const inUse =
    remove.error instanceof ApiFailure && remove.error.status === 409
      ? (remove.error.data.used_by as string[])
      : null;
  return (
    <div className="stack">
      {remove.error && (
        <p className="err" role="alert">
          {inUse
            ? `Still played by ${inUse.join(', ')}. Change those scenarios first.`
            : explain(remove.error)}
        </p>
      )}
      <div className="ledger" style={COLS}>
        <div className="lg-row lg-head">
          <span>File</span>
          <span>Type</span>
          <span className="lg-hide-md">Size</span>
          <span className="lg-hide-md">Added</span>
          <span>
            <span className="sr-only">Delete</span>
          </span>
        </div>
        {rows.length === 0 && <p className="lg-empty">No audio yet. Upload a WAV or pcap file.</p>}
        {rows.map((m) => (
          <div className="lg-row lg-item" key={m.id}>
            <div className="lg-main">
              <span className="sp-name txt-mono">{m.name}</span>
            </div>
            <span>{m.kind === 'wav' ? 'WAV' : 'Pcap'}</span>
            <span className="lg-x lg-hide-md" data-label="Size">
              {bytes(m.size)}
            </span>
            <span className="lg-x lg-hide-md" data-label="Added">
              {when(m.created)}
            </span>
            <span title="Hold to delete">
              <HoldButton
                iconOnly
                aria-label={`Hold to delete ${m.name}`}
                onHold={() => remove.mutate(m.id)}
              />
            </span>
          </div>
        ))}
      </div>
      <p className="s">
        Deleting removes the file for good. Audio a scenario still plays can't be deleted.
      </p>
    </div>
  );
}
