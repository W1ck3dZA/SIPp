/** Small writers for SIPp scenario XML. */
export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const indent = (text: string) =>
  text
    .split('\n')
    .map((l) => (l ? `      ${l}` : ''))
    .join('\n');

export const cdata = (text: string) =>
  `    <![CDATA[\n\n${indent(text.replace(/]]>/g, ']] >'))}\n\n    ]]>`;

export const attrs = (o: Record<string, string | number | boolean | undefined>) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== false)
    .map(([k, v]) => ` ${k}="${esc(String(v))}"`)
    .join('');

/** How many SIPp messages (send, recv, pause, nop) some XML holds: labels and actions don't count. */
export const messageCount = (xml: string) =>
  xml.match(/^ {2}<(send|recv|pause|nop)\b/gm)?.length ?? 0;

/** A nop that only runs actions. */
export const nop = (actions: string[], extra: Record<string, string | undefined> = {}) =>
  [
    `  <nop${attrs(extra)}>`,
    '    <action>',
    ...actions.map((a) => `      ${a}`),
    '    </action>',
    '  </nop>',
  ].join('\n');
