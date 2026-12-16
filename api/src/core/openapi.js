// openapi.js: shared OpenAPI 3.1 components for the API standard.
// Copy into src/core/ unchanged and spread these into your spec; never redefine them per service.
//
//   const spec = {
//     openapi: '3.1.0',
//     components: { schemas: SHARED_SCHEMAS, responses: SHARED_RESPONSES,
//                   parameters: SHARED_PARAMETERS, securitySchemes: SECURITY_SCHEMES },
//     security: [{ AuthToken: [] }],
//     paths: { ... },
//   };

export const SECURITY_SCHEMES = {
  AuthToken: { type: 'apiKey', in: 'header', name: 'X-Auth-Token' },
};

const fieldErrors = {
  type: 'object',
  description: 'field -> rule -> { message }',
  additionalProperties: {
    type: 'object',
    additionalProperties: {
      type: 'object',
      required: ['message'],
      properties: { message: { type: 'string' } },
    },
  },
};

export const SHARED_SCHEMAS = {
  Error: {
    type: 'object',
    required: ['auth_token', 'data', 'error', 'message', 'request_id', 'status'],
    properties: {
      auth_token: { type: 'string' },
      data: { type: 'object', additionalProperties: true },
      error: { type: 'string', description: 'HTTP status as a string', examples: ['404'] },
      message: { type: 'string', examples: ['bad identifier'] },
      request_id: { type: 'string' },
      status: { type: 'string', enum: ['error'] },
    },
  },
  ValidationError: {
    allOf: [
      { $ref: '#/components/schemas/Error' },
      {
        type: 'object',
        properties: {
          data: fieldErrors,
          error: { enum: ['400'] },
          message: { enum: ['invalid data'] },
        },
      },
    ],
  },
};

const errorBody = (ref) => ({
  'application/json': { schema: { $ref: `#/components/schemas/${ref}` } },
});

export const SHARED_RESPONSES = {
  BadRequest: {
    description: 'invalid data, or the body could not be parsed',
    content: errorBody('ValidationError'),
  },
  Unauthorized: { description: 'invalid credentials', content: errorBody('Error') },
  Forbidden: { description: 'forbidden', content: errorBody('Error') },
  NotFound: { description: 'bad identifier', content: errorBody('Error') },
  BadGateway: { description: '<dependency> unavailable', content: errorBody('Error') },
};

export const SHARED_PARAMETERS = {
  AccountId: {
    name: 'accountId',
    in: 'path',
    required: true,
    schema: { type: 'string', pattern: '^[0-9a-f]{32}$' },
  },
  PageSize: {
    name: 'page_size',
    in: 'query',
    schema: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
  },
  StartKey: {
    name: 'start_key',
    in: 'query',
    description: 'Opaque. Pass the previous next_start_key.',
    schema: { type: 'string' },
  },
  Ascending: {
    name: 'ascending',
    in: 'query',
    description: 'Oldest first. Default is newest first.',
    schema: { type: 'boolean' },
  },
  CreatedFrom: {
    name: 'created_from',
    in: 'query',
    description: 'ISO 8601 in UTC',
    schema: { type: 'string', format: 'date-time', examples: ['2026-10-09T00:00:00Z'] },
  },
  CreatedTo: {
    name: 'created_to',
    in: 'query',
    description: 'ISO 8601 in UTC',
    schema: { type: 'string', format: 'date-time', examples: ['2026-10-10T00:00:00Z'] },
  },
};

/** The success envelope around a data schema. Use { list: true } for list routes. */
export const successOf = (dataSchema, { list = false } = {}) => ({
  type: 'object',
  required: ['auth_token', 'data', 'request_id', 'status'],
  properties: {
    auth_token: { type: 'string' },
    data: list ? { type: 'array', items: dataSchema } : dataSchema,
    request_id: { type: 'string' },
    status: { type: 'string', enum: ['success'] },
    revision: { type: 'string' },
    timestamp: { type: 'string', format: 'date-time' },
    version: { type: 'string' },
    node: { type: 'string' },
    ...(list && {
      page_size: { type: 'integer' },
      start_key: { type: 'string' },
      next_start_key: { type: 'string' },
    }),
  },
});

/** Wrap a data schema as a ready-to-use 200/201 response object. */
export const okResponse = (description, dataSchema, opts) => ({
  description,
  content: { 'application/json': { schema: successOf(dataSchema, opts) } },
});
