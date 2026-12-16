import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { seed } from '../../../../src/modules/sipp/seed.js';
import { compile } from '../../../../src/modules/sipp/scenarios/compile/index.js';
import { readSteps } from '../../../../src/modules/sipp/scenarios/steps.js';
import { CARRIER_SIMULATOR } from '../../../../src/modules/sipp/scenarios/simulator.js';
import { TEMPLATES } from '../../../../src/modules/sipp/scenarios/templates.js';
import type { Step } from '../../../../src/modules/sipp/scenarios/types.js';

const media = (name: string) => ({ path: `/media/${name}`, kind: 'wav' as const });
const build = (role: 'uac' | 'uas', steps: Step[]) =>
  compile({ name: 'T', role, codec: 'pcma', steps }, media);

describe('chance, go to and waits', () => {
  it('draws a number per call and jumps when it falls under the percentage', () => {
    const xml = build('uas', [
      { type: 'chance', percent: 33.3, next: 'x' },
      { type: 'go_to', next: 'x' },
      { type: 'label', id: 'x' },
    ]);
    expect(xml).toContain('<nop test="hit_0" next="x">');
    expect(xml).toContain('<sample assign_to="roll_0" distribution="uniform" min="0" max="100"/>');
    expect(xml).toContain(
      '<test assign_to="hit_0" variable="roll_0" compare="less_than" value="33.3"/>',
    );
    expect(xml).toContain('<nop next="x"/>');
  });

  it('gives up waiting after a fixed or random time, and counts the draw as a message', () => {
    const xml = build('uac', [
      { type: 'send_request', method: 'INVITE', sdp: true },
      { type: 'expect_request', method: 'BYE', wait_ms: 5000, max_wait_ms: 9000, on_timeout: 'x' },
      { type: 'send_request', method: 'CANCEL' },
      { type: 'expect_request', method: 'BYE', wait_ms: 2000, on_timeout: 'x' },
      { type: 'label', id: 'x' },
    ]);
    expect(xml).toContain(
      '<sample assign_to="wait_1" distribution="uniform" min="5000" max="9000"/>',
    );
    expect(xml).toContain('<recv request="BYE" timeout="[$wait_1]" ontimeout="x"/>');
    expect(xml).toContain('<recv request="BYE" timeout="2000" ontimeout="x"/>');
    expect(xml).toContain('branch=[branch-3]'); // INVITE at 0, draw at 1, recv at 2, CANCEL at 3
  });

  it('loops audio until the call ends', () => {
    const xml = build('uas', [{ type: 'play_audio', media: 'a.wav', loop: true }]);
    expect(xml).toContain('rtp_stream="/media/a.wav,-1,8"');
  });

  it('keeps answering the INVITE after an ACK, so a later failure branch still retransmits', () => {
    const xml = compile({ ...CARRIER_SIMULATOR, codec: 'pcma' }, media);
    const busy = xml.slice(xml.indexOf('<label id="busy"/>'));
    expect(busy).toMatch(/<send retrans="500">\s*<!\[CDATA\[\s*SIP\/2\.0 486 Busy Here/);
    expect(busy).toContain('[last_To:];tag=[pid]LadderTag01[call_number]');
  });
});

describe('reading flow steps', () => {
  const read = (steps: unknown[]) => {
    const errors: string[] = [];
    readSteps(steps, (field, rule) => errors.push(`${field} ${rule}`));
    return errors;
  };

  it('checks percentages, waits and labels', () => {
    expect(
      read([
        { type: 'chance', percent: 0, next: 'x' },
        { type: 'go_to' },
        { type: 'expect_request', method: 'BYE', wait_ms: 5000, max_wait_ms: 10 },
        { type: 'expect_request', method: 'BYE', wait_ms: 5000, on_timeout: 'nowhere' },
        { type: 'label', id: 'x' },
      ]),
    ).toEqual([
      'steps.0.percent minimum',
      'steps.1.next required',
      'steps.2.max_wait_ms minimum',
      'steps.3.on_timeout not_found',
    ]);
  });

  it('accepts the carrier simulator as it is', () => {
    expect(read(CARRIER_SIMULATOR.steps)).toEqual([]);
  });
});

describe('seeding templates', () => {
  const fakes = (names: string[], seeded?: string[]) => {
    const created: string[] = [];
    let marked: string[] = seeded ?? [];
    const all = () => [...names, ...created].map((name) => ({ name }));
    return {
      created,
      marked: () => marked,
      deps: {
        seedDir: mkdtempSync(join(tmpdir(), 'seed-')),
        media: { list: () => [{}] },
        scenarios: { list: all, create: (t: { name: string }) => created.push(t.name) },
        scenarioRepo: {
          count: () => all().length,
          seededTemplates: () => (seeded ? marked : undefined),
          markSeeded: (n: string[]) => (marked = n),
        },
      } as unknown as Parameters<typeof seed>[0],
    };
  };
  const OLD = TEMPLATES.filter((t) => t !== CARRIER_SIMULATOR).map((t) => t.name);

  it('adds a new template to an install from before, once', async () => {
    const f = fakes(OLD.slice(1)); // the team deleted the first one
    await seed(f.deps);
    expect(f.created).toEqual(['Carrier simulator']);
    expect(f.marked()).toContain('Carrier simulator');
  });

  it('does not bring back a template the team deleted', async () => {
    const f = fakes(['Mine'], [...OLD, 'Carrier simulator']);
    await seed(f.deps);
    expect(f.created).toEqual([]);
  });
});
