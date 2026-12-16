import { op, type Paths } from '../../../lib/openapi.js';

const BASE = '/v2/accounts/{accountId}/sipp/scenarios';
const ids = ['id'];

export const scenarioPaths: Paths = {
  [BASE]: {
    get: op('List scenarios', 'scenarios', { list: true }),
    put: op('Create a scenario', 'scenarios', { status: 201, body: true }),
  },
  [`${BASE}/{id}`]: {
    get: op('Read a scenario with its XML', 'scenarios', { ids }),
    post: op('Replace a scenario', 'scenarios', { ids, body: true }),
    patch: op('Change part of a scenario', 'scenarios', { ids, body: true }),
    delete: op('Delete a scenario', 'scenarios', { ids }),
  },
  [`${BASE}/{id}/copies`]: {
    put: op('Copy a scenario', 'scenarios', { ids, status: 201 }),
  },
  '/v2/accounts/{accountId}/sipp/scenario_previews': {
    put: op('Compile steps to XML without saving', 'scenarios', { status: 201, body: true }),
  },
};
