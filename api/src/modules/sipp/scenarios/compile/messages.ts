import type { Codec, Method, Role } from '../types.js';
import { sdp } from './sdp.js';

/** What the compiler knows when it writes one message. */
export type MessageContext = {
  role: Role;
  codec: Codec;
  cseq: number;
  /** [branch] for a new transaction, or [branch-N] to reuse the INVITE's (CANCEL, ACK for a failure). */
  branch: string;
  /** The last request this side received, so a 1xx-6xx to an INVITE gets a To tag. */
  answering?: Method;
};

const TAG_UAC = 'tag=[pid]SIPpTag00[call_number]';
const TAG_UAS = 'tag=[pid]SIPpTag01[call_number]';

function withBody(lines: string[], body: boolean, codec: Codec, extra: string[]): string[] {
  const out = [...lines, ...extra];
  if (!body) return [...out, 'Content-Length: 0'];
  return [...out, 'Content-Type: application/sdp', 'Content-Length: [len]', '', ...sdp(codec)];
}

const extraLines = (headers?: string) =>
  (headers ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

/** The caller's side: requests in its own dialog. */
function uacRequest(method: Method, ctx: MessageContext): string[] {
  const inDialog =
    method !== 'INVITE' && method !== 'OPTIONS' && method !== 'REGISTER' && method !== 'CANCEL';
  const uri =
    method === 'REGISTER'
      ? 'sip:[remote_ip]:[remote_port]'
      : 'sip:[service]@[remote_ip]:[remote_port]';
  const to =
    method === 'REGISTER'
      ? '<sip:[caller]@[remote_ip]>'
      : '<sip:[service]@[remote_ip]:[remote_port]>';
  return [
    `${method} ${uri} SIP/2.0`,
    `Via: SIP/2.0/[transport] [local_ip]:[local_port];branch=${ctx.branch}`,
    `From: "[caller]" <sip:[caller]@[local_ip]:[local_port]>;${TAG_UAC}`,
    `To: ${to}${inDialog ? '[peer_tag_param]' : ''}`,
    'Call-ID: [call_id]',
    `CSeq: ${ctx.cseq} ${method}`,
    'Contact: <sip:[caller]@[local_ip]:[local_port];transport=[transport]>',
    'Max-Forwards: 70',
    'User-Agent: sipp-harness',
  ];
}

/** The answering side: requests back to the caller, using what was captured from the INVITE. */
function uasRequest(method: Method, ctx: MessageContext): string[] {
  return [
    `${method} [$remote_contact] SIP/2.0`,
    `Via: SIP/2.0/[transport] [local_ip]:[local_port];branch=${ctx.branch}`,
    `From: [$local_to];${TAG_UAS}`,
    'To: [$remote_from]',
    'Call-ID: [call_id]',
    `CSeq: ${ctx.cseq} ${method}`,
    'Contact: <sip:[local_ip]:[local_port];transport=[transport]>',
    'Max-Forwards: 70',
    'User-Agent: sipp-harness',
  ];
}

export function request(
  method: Method,
  ctx: MessageContext,
  o: { sdp?: boolean; headers?: string },
): string {
  const lines = ctx.role === 'uac' ? uacRequest(method, ctx) : uasRequest(method, ctx);
  return withBody(lines, Boolean(o.sdp), ctx.codec, extraLines(o.headers)).join('\n');
}

export function response(
  code: number,
  reason: string,
  ctx: MessageContext,
  o: { sdp?: boolean; headers?: string },
): string {
  const tag =
    ctx.answering === 'INVITE' && code > 100 ? `;${ctx.role === 'uas' ? TAG_UAS : TAG_UAC}` : '';
  const lines = [
    `SIP/2.0 ${code} ${reason}`,
    '[last_Via:]',
    '[last_From:]',
    `[last_To:]${tag}`,
    '[last_Call-ID:]',
    '[last_CSeq:]',
    'Contact: <sip:[local_ip]:[local_port];transport=[transport]>',
    'User-Agent: sipp-harness',
  ];
  return withBody(lines, Boolean(o.sdp), ctx.codec, extraLines(o.headers)).join('\n');
}
