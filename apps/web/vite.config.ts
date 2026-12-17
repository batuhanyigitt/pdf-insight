import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import { vendorAssets } from './vite/vendor-assets.ts';

/**
 * GitHub Pages serves the app from `/<repository>/`. CI passes the repository name through
 * BASE_PATH, so the build never hard-codes it; `/pdf-insight/` is the local fallback.
 */
function resolveBasePath(value: string | undefined): string {
  const segment = (value ?? 'pdf-insight').trim().replace(/^\/+|\/+$/g, '');
  return segment.length > 0 ? `/${segment}/` : '/';
}

export default defineConfig(({ command, isPreview }) => ({
  // `vite preview` must serve the build under the same base path it was built with.
  base: command === 'build' || isPreview === true ? resolveBasePath(process.env['BASE_PATH']) : '/',
  // One .env / .env.example at the repository root serves the whole monorepo.
  envDir: '../..',
  plugins: [react(), tailwindcss(), vendorAssets()],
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
