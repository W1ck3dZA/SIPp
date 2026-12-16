import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { versionDefine, versionFile } from './vite-version.ts';

// In development the API runs on its own port; the portal reaches it through this proxy, as it does in production
// where the API serves the built portal itself.
export default defineConfig({
  plugins: [react(), versionFile()],
  define: versionDefine,
  server: { proxy: { '/v2': process.env.SIPP_API_URL ?? 'http://127.0.0.1:3000' } },
});
