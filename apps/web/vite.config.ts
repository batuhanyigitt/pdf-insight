import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

import { contentSecurityPolicy } from './vite/content-security-policy.ts';
import { vendorAssets } from './vite/vendor-assets.ts';

/**
 * GitHub Pages serves the app from `/<repository>/`. CI passes the repository name through
 * BASE_PATH, so the build never hard-codes it; `/pdf-insight/` is the local fallback.
 */
function resolveBasePath(value: string | undefined): string {
  const segment = (value ?? 'pdf-insight').trim().replace(/^\/+|\/+$/g, '');
  return segment.length > 0 ? `/${segment}/` : '/';
}

const ENV_DIR = '../..';

export default defineConfig(({ command, mode, isPreview }) => ({
  // `vite preview` must serve the build under the same base path it was built with.
  base: command === 'build' || isPreview === true ? resolveBasePath(process.env['BASE_PATH']) : '/',
  // One .env / .env.example at the repository root serves the whole monorepo.
  envDir: ENV_DIR,
  plugins: [
    react(),
    tailwindcss(),
    vendorAssets(),
    contentSecurityPolicy(loadEnv(mode, ENV_DIR, 'VITE_')['VITE_API_URL']),
  ],
  build: {
    sourcemap: true,
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
}));
