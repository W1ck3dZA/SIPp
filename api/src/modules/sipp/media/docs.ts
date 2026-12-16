import { op, type Paths } from '../../../lib/openapi.js';

const BASE = '/v2/accounts/{accountId}/sipp/media';
const ids = ['id'];

export const mediaPaths: Paths = {
  [BASE]: {
    get: op('List audio files', 'media', { list: true }),
    put: op('Upload an audio file', 'media', { status: 201, body: true }),
  },
  [`${BASE}/{id}`]: {
    get: op('Read an audio file', 'media', { ids }),
    delete: op('Delete an audio file', 'media', { ids }),
  },
};
