import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload as UploadIcon } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { ApiFailure, explain, send } from '../../lib/api';
import { useSession } from '../../lib/session';

const MAX = 20 * 1024 * 1024;

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

function problem(err: Error): string {
  if (!(err instanceof ApiFailure)) return explain(err);
  return err.field('name') ?? err.field('content_base64') ?? explain(err);
}

/** Pick a .wav or .pcap of up to 20 MB; it uploads straight away under its own file name. */
export function Upload() {
  const { base } = useSession();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const up = useMutation({
    mutationFn: async (f: File) =>
      send('PUT', `${base}/media`, { name: f.name, content_base64: await toBase64(f) }),
    onSuccess: (_d, f) => (
      setNote(`${f.name} added.`),
      void qc.invalidateQueries({ queryKey: ['media'] })
    ),
  });
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    setNote('');
    if (!f) return;
    if (!/\.(wav|pcap)$/i.test(f.name)) return setNote('Choose a .wav or .pcap file.');
    if (f.size > MAX) return setNote('That file is over 20 MB.');
    up.mutate(f);
  };
  const err = up.error ? problem(up.error) : '';
  return (
    <div className="adm-bar">
      <input ref={input} type="file" accept=".wav,.pcap,audio/wav" hidden onChange={pick} />
      <button
        className="pb pb-go"
        type="button"
        onClick={() => input.current?.click()}
        disabled={up.isPending}
        title="Upload a WAV or pcap file"
      >
        <UploadIcon size={16} aria-hidden="true" /> {up.isPending ? 'Uploading' : 'Upload'}
      </button>
      {(err || note) && (
        <span className={err ? 'sp-act-err' : 's'} role={err ? 'alert' : 'status'}>
          {err || note}
        </span>
      )}
    </div>
  );
}
