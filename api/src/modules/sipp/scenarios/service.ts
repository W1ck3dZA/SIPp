import { ApiError, newId, toIso } from '../../../core/api.js';
import type { MediaService } from '../media/service.js';
import { checkMedia, present, runXml, shownXml, summary } from './render.js';
import type { ScenarioRepository } from './repository.js';
import { parseInput } from './schema.js';
import type { CompileOptions } from './compile/index.js';
import type { Codec, Scenario, ScenarioInput } from './types.js';

/** Scenarios: stored as steps or XML. The XML shown always matches what a run would get. */
export function createScenarioService(repo: ScenarioRepository, media: MediaService) {
  const find = (id: string) => {
    const s = repo.get(id);
    if (!s) throw new ApiError(404, 'bad identifier', { scenario_id: id });
    return s;
  };
  const create = (input: ScenarioInput): Scenario => {
    checkMedia(media, input);
    const now = toIso(new Date());
    const s: Scenario = { ...input, id: newId(), created: now, updated: now };
    repo.insert(s);
    return present(s);
  };
  const replace = (id: string, input: ScenarioInput): Scenario => {
    const current = find(id);
    checkMedia(media, input);
    const s: Scenario = { ...current, ...input, updated: toIso(new Date()) };
    repo.save(s);
    return present(s);
  };

  return {
    list: () => repo.list().map(summary),
    get: (id: string) => present(find(id)),
    create,
    replace,
    /** Merge the sent fields, then check the result as a whole. */
    patch: (id: string, data: Record<string, unknown>) =>
      replace(id, parseInput({ ...find(id), ...data })),
    copy(id: string): Scenario {
      const s = find(id);
      return create({ ...s, name: `Copy of ${s.name}`.slice(0, 100) });
    },
    remove(id: string): Scenario {
      const s = find(id);
      repo.remove(id);
      return present(s);
    },
    /** Compile without saving, for the editor's live XML tab. */
    preview: (input: ScenarioInput) => (checkMedia(media, input), { xml: shownXml(input) }),
    forRun: (s: Scenario, o?: CompileOptions & { codec?: Codec }) => runXml(media, s, o),
  };
}

export type ScenarioService = ReturnType<typeof createScenarioService>;
