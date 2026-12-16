import { ValidationError } from '../../../core/api.js';
import type { MediaService } from '../media/service.js';
import { compile, type CompileOptions, type MediaFile } from './compile/index.js';
import type { Codec, Scenario, ScenarioInput, ScenarioSummary } from './types.js';

const PLACEHOLDER = /\{\{media:([^}]+)\}\}/g;
type Shown = Pick<Scenario, 'name' | 'role' | 'codec' | 'steps' | 'mode' | 'xml'>;

/** XML for display: media shown as {{media:name}} placeholders, the same form hand-written XML uses. */
export function shownXml(s: Shown): string {
  if (s.mode === 'xml') return s.xml;
  return compile(s, (name) => ({
    path: `{{media:${name}}}`,
    kind: name.toLowerCase().endsWith('.pcap') ? 'pcap' : 'wav',
  }));
}

export const present = (s: Scenario): Scenario => ({ ...s, xml: shownXml(s) });

export const summary = (s: Scenario): ScenarioSummary => ({
  id: s.id,
  name: s.name,
  role: s.role,
  mode: s.mode,
  description: s.description,
  updated: s.updated,
  step_count: s.mode === 'steps' ? s.steps.length : 0,
});

/** Every play step must name media that exists. */
export function checkMedia(media: MediaService, input: ScenarioInput): void {
  const errors: Record<string, Record<string, { message: string }>> = {};
  input.steps.forEach((s, i) => {
    if (s.type === 'play_audio' && !media.resolve(s.media, input.codec)) {
      errors[`steps.${i}.media`] = {
        not_found: { message: `There is no audio called ${s.media}` },
      };
    }
  });
  if (Object.keys(errors).length) throw new ValidationError(errors);
}

/** The XML a run executes: real file paths for the given codec. */
export function runXml(
  media: MediaService,
  s: Scenario,
  o: CompileOptions & { codec?: Codec } = {},
): string {
  const codec = o.codec ?? s.codec;
  const resolve = (name: string): MediaFile => {
    const file = media.resolve(name.trim(), codec);
    if (!file)
      throw new ValidationError({
        scenario_id: {
          not_found: { message: `The scenario plays ${name}, which is not in the media library` },
        },
      });
    return file;
  };
  if (s.mode === 'steps') return compile(s, resolve, o);
  return s.xml.replace(PLACEHOLDER, (_, name: string) => resolve(name).path);
}
