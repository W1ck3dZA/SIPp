import {
  SECURITY_SCHEMES,
  SHARED_PARAMETERS,
  SHARED_RESPONSES,
  SHARED_SCHEMAS,
  okResponse,
} from '../core/openapi.js';

export type Operation = Record<string, unknown>;
export type Paths = Record<string, Record<string, Operation>>;

type OpOptions = {
  status?: 200 | 201 | 202;
  list?: boolean;
  body?: boolean;
  data?: Record<string, unknown>;
  ids?: string[];
  /** No account in the path (the sign-in routes). */
  global?: boolean;
  /** No token needed. */
  open?: boolean;
  /** A file download of this media type instead of the JSON envelope. */
  file?: string;
};

const ANY = { type: 'object', additionalProperties: true };
const ref = (name: string) => ({ $ref: `#/components/responses/${name}` });

/** The success response: the envelope, or a file of the given type. */
const okOf = (summary: string, o: OpOptions) =>
  o.file
    ? {
        description: summary,
        content: { [o.file]: { schema: { type: 'string', format: 'binary' } } },
      }
    : okResponse(summary, o.data ?? ANY, { list: o.list });

/** One documented operation: a plain-action summary, a tag, the envelope, the shared error responses. */
export function op(summary: string, tag: string, o: OpOptions = {}): Operation {
  const params = [
    ...(o.global ? [] : [{ $ref: '#/components/parameters/AccountId' }]),
    ...(o.ids ?? []).map((name) => ({
      name,
      in: 'path',
      required: true,
      schema: { type: 'string' },
    })),
    ...(o.list
      ? ['PageSize', 'StartKey', 'Ascending'].map((p) => ({ $ref: `#/components/parameters/${p}` }))
      : []),
  ];
  return {
    summary,
    tags: [tag],
    ...(params.length && { parameters: params }),
    ...(o.open && { security: [] }),
    ...(o.body && {
      requestBody: {
        content: { 'application/json': { schema: { type: 'object', properties: { data: ANY } } } },
      },
    }),
    responses: {
      [o.status ?? 200]: okOf(summary, o),
      400: ref('BadRequest'),
      401: ref('Unauthorized'),
      403: ref('Forbidden'),
      404: ref('NotFound'),
    },
  };
}

/** The whole document, served at /v2/sipp/openapi.json. */
export function buildSpec(paths: Paths, version: string) {
  return {
    openapi: '3.1.0',
    info: { title: 'Ladder API', version },
    components: {
      schemas: SHARED_SCHEMAS,
      responses: SHARED_RESPONSES,
      parameters: SHARED_PARAMETERS,
      securitySchemes: SECURITY_SCHEMES,
    },
    security: [{ AuthToken: [] }],
    paths,
  };
}
