// Fails when a source file is too long to be one idea. Same limits as references/splitting-code.md.
// Usage: node scripts/check-size.mjs [dir ...]   (defaults to src and test)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MAX_LINES = 200; // code lines (blank lines and comment-only lines are not counted)
const SKIP = [/node_modules/, /dist/, /src\/core\//]; // src/core is the vendored api-design file
const EXT = /\.(ts|js|mjs)$/;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (SKIP.some((re) => re.test(path.replaceAll('\\', '/')))) continue;
    if (statSync(path).isDirectory()) yield* walk(path);
    else if (EXT.test(name)) yield path;
  }
}

const countCode = (text) =>
  text.split('\n').filter((l) => l.trim() && !l.trim().startsWith('//')).length;

let failed = 0;
for (const dir of process.argv.slice(2).length ? process.argv.slice(2) : ['src', 'test']) {
  for (const file of walk(dir)) {
    const lines = countCode(readFileSync(file, 'utf8'));
    if (lines > MAX_LINES) {
      console.error(`${file}: ${lines} lines (max ${MAX_LINES}). Split it by role.`);
      failed++;
    }
  }
}
process.exit(failed ? 1 : 0);
