import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { MediaService } from './media/service.js';
import type { ScenarioRepository } from './scenarios/repository.js';
import type { ScenarioService } from './scenarios/service.js';
import { TEMPLATES } from './scenarios/templates.js';

type SeedDeps = {
  seedDir: string;
  scenarios: ScenarioService;
  scenarioRepo: ScenarioRepository;
  media: MediaService;
};

/**
 * First start only: load the repo's media, the built-in templates, and the XML scenarios the team used before the
 * portal (scenarios/imported), with their /root/sipp paths turned into {{media:name}} placeholders.
 */
export async function seed(d: SeedDeps): Promise<void> {
  if (!d.seedDir || !existsSync(d.seedDir)) return;
  if (!d.media.list().length) await seedMedia(join(d.seedDir, 'media'), d.media);
  if (d.scenarioRepo.count()) return;
  for (const t of TEMPLATES)
    tryCreate(() => d.scenarios.create({ ...t, mode: 'steps', codec: 'pcma', xml: '' }));
  seedImported(join(d.seedDir, 'scenarios', 'imported'), d.scenarios);
}

function seedImported(dir: string, scenarios: ScenarioService) {
  if (!existsSync(dir)) return;
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith('.xml'))
    .sort()) {
    const xml = importXml(readFileSync(join(dir, file), 'utf8'));
    const name = `${xml.match(/<scenario name="([^"]+)"/)?.[1] ?? file} (${file.replace(/\.xml$/, '')})`;
    const role = file.startsWith('uas') ? 'uas' : 'uac';
    const description = `Imported from ${file}.`;
    tryCreate(() =>
      scenarios.create({
        name: name.slice(0, 100),
        role,
        mode: 'xml',
        codec: 'pcma',
        steps: [],
        xml,
        description,
      }),
    );
  }
}

async function seedMedia(dir: string, media: MediaService) {
  if (!existsSync(dir)) return;
  for (const file of readdirSync(dir)
    .filter((f) => /\.(wav|pcap)$/i.test(f))
    .sort()) {
    await media.create(file, join(dir, file)).catch(() => undefined); // no converter: start without it
  }
}

/** Old scenarios pointed at /root/sipp/wav and /root/sipp/pcap, and looped pcaps with ",-1", which SIPp rejects. */
export function importXml(xml: string): string {
  return xml
    .replace(/play_pcap_audio="([^"]+?),-?\d+"/g, 'play_pcap_audio="$1"')
    .replace(/\/root\/sipp\/(?:wav|pcap)\/([A-Za-z0-9._-]+)/g, '{{media:$1}}');
}

function tryCreate(create: () => unknown) {
  try {
    create();
  } catch {
    // A template whose media is missing is skipped rather than stopping the start-up.
  }
}
