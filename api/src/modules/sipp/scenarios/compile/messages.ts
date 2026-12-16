import type { Codec, Method, Role } from '../types.js';
import { sdp, type MediaPort } from './sdp.js';

/** What the compiler knows when it writes one message. */
export type MessageContext = {
  role: Role;
  codec: Codec;
  cseq: number;
  /** [branch] for a new transaction, or [branch-N] to reuse the INVITE's (CANCEL, ACK for a failure). */
  branch: string;
  /** The last request this side received, so a 1xx-6xx to an INVITE gets a To tag. */
  answering?: Method;
  /** A SIP domain was set for the run, so From uses it rather than this side's address. */
  domain?: boolean;
  mediaPort?: MediaPort;
};

const TAG_UAC = 'tag=[pid]LadderTag00[call_number]';
const TAG_UAS = 'tag=[pid]LadderTag01[call_number]';

function withBody(lines: string[], body: boolean, ctx: MessageContext, extra: string[]): string[] {
  const out = [...lines, ...extra];
  if (!body) return [...out, 'Content-Length: 0'];
  const sdpLines = sdp(ctx.codec, ctx.mediaPort);
  return [...out, 'Content-Type: application/sdp', 'Content-Length: [len]', '', ...sdpLines];
}

const extraLines = (headers?: string) =>
  (headers ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

/**
 * The caller's side: requests in its own dialog. [domain] is the run's SIP domain, or the target host and port
 * when none is set, so the request URI is the same as calling the host directly.
 */
function uacRequest(method: Method, ctx: MessageContext, auth: boolean): string[] {
  const inDialog = !['INVITE', 'OPTIONS', 'REGISTER', 'CANCEL'].includes(method);
  const register = method === 'REGISTER';
  const uri = register ? 'sip:[domain]' : 'sip:[service]@[domain]';
  const to = register ? '<sip:[caller]@[domain]>' : '<sip:[service]@[domain]>';
  const fromHost = ctx.domain || register ? '[domain]' : '[local_ip]:[local_port]';
  return [
    `${method} ${uri} SIP/2.0`,
    `Via: SIP/2.0/[transport] [local_ip]:[local_port];branch=${ctx.branch}`,
    `From: "[caller]" <sip:[caller]@${fromHost}>;${TAG_UAC}`,
    `To: ${to}${inDialog ? '[peer_tag_param]' : ''}`,
    'Call-ID: [call_id]',
    `CSeq: ${ctx.cseq} ${method}`,
    'Contact: <sip:[caller]@[local_ip]:[local_port];transport=[transport]>',
    'Max-Forwards: 70',
    ...(auth ? ['[authentication]'] : []),
    'User-Agent: sipp-harness',
  ];
}

/** The answering side: requests back to the caller, using what was captured from the INVITE. */
function uasRequest(method: Method, ctx: MessageContext, auth: boolean): string[] {
  return [
    `${method} [$remote_contact] SIP/2.0`,
    `Via: SIP/2.0/[transport] [local_ip]:[local_port];branch=${ctx.branch}`,
    `From: [$local_to];${TAG_UAS}`,
    'To: [$remote_from]',
    'Call-ID: [call_id]',
    `CSeq: ${ctx.cseq} ${method}`,
    'Contact: <sip:[local_ip]:[local_port];transport=[transport]>',
    'Max-Forwards: 70',
    ...(auth ? ['[authentication]'] : []),
    'User-Agent: sipp-harness',
  ];
}

export function request(
  method: Method,
  ctx: MessageContext,
  o: { sdp?: boolean; headers?: string; auth?: boolean },
): string {
  const build = ctx.role === 'uac' ? uacRequest : uasRequest;
  const lines = build(method, ctx, Boolean(o.auth));
  return withBody(lines, Boolean(o.sdp), ctx, extraLines(o.headers)).join('\n');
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
  return withBody(lines, Boolean(o.sdp), ctx, extraLines(o.headers)).join('\n');
}
