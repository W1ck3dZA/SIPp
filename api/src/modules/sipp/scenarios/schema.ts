import { XMLValidator } from 'fast-xml-parser';
import { validator } from '../../../core/api.js';
import { readSteps } from './steps.js';
import type { Codec, Mode, Role, ScenarioInput } from './types.js';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

type V = ReturnType<typeof validator>;

/** One of the allowed values, or the fallback when the field is missing. */
function oneOf<T extends string>(
  v: V,
  data: Record<string, unknown>,
  field: string,
  [allowed, fallback, message]: [T[], T | undefined, string],
): T {
  const value = (data[field] ?? fallback) as T;
  if (!allowed.includes(value)) v.add(field, 'enum', message);
  return value;
}

/** Check a whole scenario. Steps mode needs valid steps; xml mode needs well-formed XML with a <scenario>. */
export function parseInput(data: Record<string, unknown>): ScenarioInput {
  const v = validator();
  const add = v.add.bind(v);
  const name = str(data.name, 100);
  if (!name) v.add('name', 'required', 'Give the scenario a name');
  const role = oneOf<Role>(v, data, 'role', [
    ['uac', 'uas'],
    undefined,
    'Choose call out (uac) or answer (uas)',
  ]);
  const mode = oneOf<Mode>(v, data, 'mode', [['steps', 'xml'], 'steps', 'Choose steps or xml']);
  const codec = oneOf<Codec>(v, data, 'codec', [['pcma', 'pcmu'], 'pcma', 'Choose pcma or pcmu']);
  const steps = mode === 'steps' ? readSteps(data.steps, add) : [];
  const xml = mode === 'xml' ? str(data.xml, 200_000) : '';
  if (mode === 'xml') checkXml(xml, add);
  v.throw();
  return { name, role, mode, codec, steps, xml, description: str(data.description, 500) };
}

export function checkXml(xml: string, add: (f: string, r: string, m: string) => void): void {
  if (!xml) return add('xml', 'required', 'Paste or write the scenario XML');
  const result = XMLValidator.validate(xml.replace(/<!DOCTYPE[^>]*>/, ''));
  if (result !== true) return add('xml', 'format', `Line ${result.err.line}: ${result.err.msg}`);
  if (!/<scenario[\s>]/.test(xml)) add('xml', 'pattern', 'The XML needs a <scenario> element');
}
