import { op, type Paths } from '../../../lib/openapi.js';

const BASE = '/v2/accounts/{accountId}/sipp/runs';
const ids = ['id'];

export const runPaths: Paths = {
  [BASE]: {
    get: op('List runs', 'runs', { list: true }),
    put: op('Start a run', 'runs', { status: 201, body: true }),
  },
  [`${BASE}/stops`]: { put: op('Stop every live run', 'runs', { status: 202 }) },
  [`${BASE}/{id}`]: { get: op('Read a run with its live numbers', 'runs', { ids }) },
  [`${BASE}/{id}/stops`]: { put: op('Stop a run', 'runs', { ids, status: 202 }) },
  [`${BASE}/{id}/logs`]: {
    get: op("Read a run's SIPp output, errors and scenario", 'runs', { ids }),
  },
  [`${BASE}/{id}/calls`]: { get: op("List a run's calls", 'runs', { ids, list: true }) },
  [`${BASE}/{id}/calls/{callId}`]: {
    get: op("Read one call's SIP messages and quality", 'runs', { ids: ['id', 'callId'] }),
  },
  [`${BASE}/{id}/quality`]: {
    get: op("Read a run's call quality, call by call", 'runs', { ids }),
  },
  [`${BASE}/{id}/calls/{callId}/timeline`]: {
    get: op("Read a call's audio second by second", 'runs', { ids: ['id', 'callId'] }),
  },
  [`${BASE}/{id}/calls/{callId}/audio`]: {
    get: op("Download a call's recording as stereo WAV", 'runs', {
      ids: ['id', 'callId'],
      file: 'audio/wav',
    }),
  },
  [`${BASE}/{id}/calls/{callId}/pcap`]: {
    get: op("Download a call's SIP and RTP as one pcap", 'runs', {
      ids: ['id', 'callId'],
      file: 'application/vnd.tcpdump.pcap',
    }),
  },
};
