import { readdir, readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

import type { Plugin } from 'vite';

/**
 * Serves runtime files of third-party libraries from the app's own origin: in development
 * through a middleware, in production as build assets. No CDN is involved, so the app works
 * under any base path (GitHub Pages: /<repo>/) and documents never touch a third party.
 *
 * - pdfjs/: PDF.js CMaps, standard fonts, ICC profiles and image decoders.
 * - ocr/:   Tesseract worker, WebAssembly cores (LSTM engine only) and Polish language data,
 *           loaded only when a scanned page needs OCR (F-10).
 */
const require = createRequire(import.meta.url);
const packageRoot = (name: string) => path.dirname(require.resolve(`${name}/package.json`));

const PDFJS_DIRECTORIES = ['cmaps', 'standard_fonts', 'iccs', 'wasm'];
/** QuickJS is PDF.js' scripting engine; scripting stays disabled, so it is not shipped. */
const PDFJS_EXCLUDED_PREFIX = 'quickjs';

const TESSERACT_CORES = [
  'tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js',
];

const CONTENT_TYPES: Record<string, string> = {
  '.wasm': 'application/wasm',
  '.js': 'text/javascript',
  '.ttf': 'font/ttf',
  '.gz': 'application/gzip',
};

/** Public path (relative to the base) → absolute file path. */
async function buildManifest(): Promise<Map<string, string>> {
  const manifest = new Map<string, string>();

  const pdfjs = packageRoot('pdfjs-dist');
  for (const directory of PDFJS_DIRECTORIES) {
    for (const file of await readdir(path.join(pdfjs, directory))) {
      if (!file.startsWith(PDFJS_EXCLUDED_PREFIX)) {
        manifest.set(`pdfjs/${directory}/${file}`, path.join(pdfjs, directory, file));
      }
    }
  }

  manifest.set(
    'ocr/worker.min.js',
    path.join(packageRoot('tesseract.js'), 'dist', 'worker.min.js'),
  );
  const core = packageRoot('tesseract.js-core');
  for (const file of TESSERACT_CORES) {
    manifest.set(`ocr/core/${file}`, path.join(core, file));
  }
  manifest.set(
    'ocr/lang/pol.traineddata.gz',
    path.join(packageRoot('@tesseract.js-data/pol'), '4.0.0_best_int', 'pol.traineddata.gz'),
  );

  return manifest;
}

async function serve(
  manifest: Promise<Map<string, string>>,
  base: string,
  request: IncomingMessage,
  response: ServerResponse,
  next: () => void,
): Promise<void> {
  const url = (request.url ?? '').split('?')[0] ?? '';
  // Exact lookup in the manifest: nothing outside the listed files can be served.
  const filePath = url.startsWith(base) ? (await manifest).get(url.slice(base.length)) : undefined;
  if (filePath === undefined) {
    next();
    return;
  }
  try {
    const data = await readFile(filePath);
    response.setHeader(
      'Content-Type',
      CONTENT_TYPES[path.extname(filePath)] ?? 'application/octet-stream',
    );
    response.end(data);
  } catch {
    next();
  }
}

export function vendorAssets(): Plugin {
  const manifest = buildManifest();
  return {
    name: 'pdf-insight:vendor-assets',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        void serve(manifest, server.config.base, request, response, next);
      });
    },
    async generateBundle() {
      for (const [fileName, filePath] of await manifest) {
        this.emitFile({ type: 'asset', fileName, source: await readFile(filePath) });
      }
    },
  };
}
