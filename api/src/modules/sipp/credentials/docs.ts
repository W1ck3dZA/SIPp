import { op, type Paths } from '../../../lib/openapi.js';

const BASE = '/v2/accounts/{accountId}/sipp/credentials';
const ids = ['id'];

export const credentialPaths: Paths = {
  [BASE]: {
    get: op('List SIP logins', 'credentials', { list: true }),
    put: op('Add a SIP login', 'credentials', { status: 201, body: true }),
  },
  [`${BASE}/{id}`]: {
    get: op('Read a SIP login', 'credentials', { ids }),
    patch: op('Change a SIP login or replace its password', 'credentials', { ids, body: true }),
    delete: op('Delete a SIP login', 'credentials', { ids }),
  },
};
