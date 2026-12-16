import { XMLValidator } from 'fast-xml-parser';
import { describe, expect, it } from 'vitest';
import {
  compile,
  type CompileInput,
} from '../../../../src/modules/sipp/scenarios/compile/index.js';
import { TEMPLATES } from '../../../../src/modules/sipp/scenarios/templates.js';
import type { Step } from '../../../../src/modules/sipp/scenarios/types.js';

const media = (name: string) => ({
  path: `/media/${name}`,
  kind: name.endsWith('.pcap') ? ('pcap' as const) : ('wav' as const),
});
const build = (role: 'uac' | 'uas', steps: Step[], codec: 'pcma' | 'pcmu' = 'pcma') =>
  compile({ name: 'Test', role, codec, steps } satisfies CompileInput, media);

describe('compile', () => {
  it.each(TEMPLATES.map((t) => [t.name, t] as const))(
    'turns the template "%s" into well-formed XML',
    (_, t) => {
      const xml = compile({ ...t, codec: 'pcma' }, media);
      expect(XMLValidator.validate(xml.replace(/<!DOCTYPE[^>]*>/, ''))).toBe(true);
      expect(xml).toContain(`<scenario name="${t.name}">`);
    },
  );

  it('measures response time on the first 2xx to an INVITE only', () => {
    const xml = build('uac', [
      { type: 'send_request', method: 'INVITE', sdp: true },
      { type: 'expect_response', code: 100, optional: true },
      { type: 'expect_response', code: 200 },
      { type: 'send_request', method: 'ACK' },
      { type: 'send_request', method: 'BYE' },
      { type: 'expect_response', code: 200 },
    ]);
    expect(xml.match(/rtd="true"/g)).toHaveLength(1);
    expect(xml).toMatch(/<recv response="200" rtd="true"\/>/);
  });

  it("gives CANCEL and a failure's ACK the INVITE's branch and CSeq", () => {
    const xml = build('uac', [
      { type: 'send_request', method: 'INVITE', sdp: true },
      { type: 'expect_response', code: 180 },
      { type: 'send_request', method: 'CANCEL' },
      { type: 'expect_response', code: 200 },
      { type: 'expect_response', code: 487 },
      { type: 'send_request', method: 'ACK', same_transaction: true },
    ]);
    expect(xml).toContain('[branch-2]'); // CANCEL is two messages after the INVITE
    expect(xml).toContain('[branch-5]');
    expect(xml.match(/CSeq: 1 /g)).toHaveLength(3);
    expect(xml).not.toContain('CSeq: 2');
  });

  it('labels do not count as messages', () => {
    const xml = build('uac', [
      { type: 'send_request', method: 'INVITE', sdp: true },
      { type: 'label', id: 'wait' },
      { type: 'expect_response', code: 487 },
      { type: 'send_request', method: 'ACK', same_transaction: true },
    ]);
    expect(xml).toContain('<label id="wait"/>');
    expect(xml).toContain('[branch-2]');
  });

  it('captures the caller when an answering side sends its own request', () => {
    const xml = build('uas', [
      { type: 'expect_request', method: 'INVITE' },
      { type: 'send_response', code: 200, sdp: true },
      { type: 'expect_request', method: 'ACK' },
      { type: 'send_request', method: 'BYE' },
      { type: 'expect_response', code: 200 },
    ]);
    expect(xml).toContain('assign_to="remote_contact"');
    expect(xml).toContain('BYE [$remote_contact] SIP/2.0');
  });

  it('streams WAV in the scenario codec and plays pcap as captured', () => {
    expect(build('uac', [{ type: 'play_audio', media: 'a.wav' }], 'pcmu')).toContain(
      'rtp_stream="/media/a.wav,1,0"',
    );
    expect(build('uac', [{ type: 'play_audio', media: 'a.wav' }], 'pcma')).toContain(
      'rtp_stream="/media/a.wav,1,8"',
    );
    expect(build('uac', [{ type: 'play_audio', media: 'b.pcap' }])).toContain(
      'play_pcap_audio="/media/b.pcap"',
    );
  });

  it('escapes names so they cannot break the XML', () => {
    const xml = compile(
      {
        name: 'A "quoted" <name> & more',
        role: 'uac',
        codec: 'pcma',
        steps: [{ type: 'pause', ms: 10 }],
      },
      media,
    );
    expect(XMLValidator.validate(xml.replace(/<!DOCTYPE[^>]*>/, ''))).toBe(true);
  });
});
