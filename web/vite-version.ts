import { readFileSync } from 'node:fs';
import type { Plugin, UserConfig } from 'vite';

/**
 * The release (package.json "version", bumped for each release) and when this build was made. Both are built into
 * the app (__APP_VERSION__, __APP_BUILD__, read by AppStatus.tsx) and written to /version.json, so a running app can
 * tell a newer one has been deployed. In vite.config.ts: plugins: [react(), versionFile()], define: versionDefine.
 */
const version = (
  JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;
const build = new Date().toISOString();
const json = JSON.stringify({ version, build });

export const versionDefine: UserConfig['define'] = {
  __APP_VERSION__: JSON.stringify(version),
  __APP_BUILD__: JSON.stringify(build),
};

export const versionFile = (): Plugin => ({
  name: 'version-file',
  configureServer(server) {
    server.middlewares.use('/version.json', (_req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(json);
    });
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: json });
  },
});
