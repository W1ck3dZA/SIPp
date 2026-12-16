import { useMutation } from '@tanstack/react-query';
import { Download, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiFailure, download, explain, saveBlob } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { Captured } from './Quality';

const fileError = (e: Error) =>
  e instanceof ApiFailure && e.status === 503
    ? 'Could not read the call recordings. Try again in a moment.'
    : e instanceof ApiFailure && e.status === 404
      ? 'This file is no longer kept. Recordings are kept for 30 days.'
      : explain(e);

/** The recording plays in the page once fetched; the pcap downloads. Both carry the token, so no plain links. */
export function Files({ runId, callId, q }: { runId: string; callId: string; q: Captured }) {
  const { base } = useSession();
  const path = `${base}/runs/${runId}/calls/${callId}`;
  const [audio, setAudio] = useState<string | null>(null);
  useEffect(() => () => void (audio && URL.revokeObjectURL(audio)), [audio]);
  const play = useMutation({
    mutationFn: () => download(`${path}/audio`),
    onSuccess: (blob) => setAudio(URL.createObjectURL(blob)),
  });
  const pcap = useMutation({
    mutationFn: () => download(`${path}/pcap`),
    onSuccess: (blob) => saveBlob(blob, `call-${callId}.pcap`),
  });
  const failed = play.error ?? pcap.error;
  return (
    <div className="stack sp-files">
      {audio && (
        <audio className="sp-audio" controls autoPlay src={audio}>
          <a href={audio} download={`call-${callId}.wav`}>
            Save the recording
          </a>
        </audio>
      )}
      <div className="dp-actions">
        {q.has_audio && !audio && (
          <button
            className="pb"
            type="button"
            onClick={() => play.mutate()}
            disabled={play.isPending}
            title="Play the call's recording: caller on the left, callee on the right"
          >
            <Play size={16} aria-hidden="true" /> {play.isPending ? 'Loading' : 'Play'}
          </button>
        )}
        {q.has_pcap && (
          <button
            className="pb"
            type="button"
            onClick={() => pcap.mutate()}
            disabled={pcap.isPending}
            aria-label="Download pcap"
            title="Download the call's SIP and RTP as one pcap, for a packet analyser"
          >
            <Download size={16} aria-hidden="true" /> {pcap.isPending ? 'Fetching' : 'Pcap'}
          </button>
        )}
        {failed && (
          <span className="sp-act-err" role="alert">
            {fileError(failed)}
          </span>
        )}
      </div>
    </div>
  );
}
