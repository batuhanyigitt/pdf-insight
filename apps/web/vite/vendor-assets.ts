import { readdir, readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

import type { Plugin } from 'vite';

/**
 * Serves the PDF.js runtime assets (CMaps, standard fonts, ICC profiles, image decoders)
 * from the app's own origin: in development through a middleware, in production as build
 * assets under `<base>/pdfjs/`. No CDN, so the app works offline and under any base path.
 */
const URL_PREFIX = 'pdfjs';
const ASSET_DIRECTORIES = ['cmaps', 'standard_fonts', 'iccs', 'wasm'];
/** QuickJS is PDF.js' scripting engine; scripting stays disabled, so it is not shipped. */
const EXCLUDED_PREFIX = 'quickjs';

const CONTENT_TYPES: Record<string, string> = {
  '.wasm': 'application/wasm',
  '.js': 'text/javascript',
  '.ttf': 'font/ttf',
};

const pdfjsRoot = path.dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'));

async function listAssets(): Promise<{ directory: string; file: string }[]> {
  const assets: { directory: string; file: string }[] = [];
  for (const directory of ASSET_DIRECTORIES) {
    for (const file of await readdir(path.join(pdfjsRoot, directory))) {
      if (!file.startsWith(EXCLUDED_PREFIX)) {
        assets.push({ directory, file });
      }
    }
  }
  return assets;
}

async function serveAsset(
  urlPrefix: string,
  request: IncomingMessage,
  response: ServerResponse,
  next: () => void,
): Promise<void> {
  const url = (request.url ?? '').split('?')[0] ?? '';
  if (!url.startsWith(urlPrefix)) {
    next();
    return;
  }
  const [directory = '', file = '', ...rest] = decodeURIComponent(
    url.slice(urlPrefix.length),
  ).split('/');
  const isSafe =
    ASSET_DIRECTORIES.includes(directory) &&
    file.length > 0 &&
    rest.length === 0 &&
    !file.includes('..') &&
    !file.startsWith(EXCLUDED_PREFIX);
  if (!isSafe) {
    next();
    return;
  }
  try {
    const data = await readFile(path.join(pdfjsRoot, directory, file));
    response.setHeader(
      'Content-Type',
      CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream',
    );
    response.end(data);
  } catch {
    next();
  }
}

export function pdfjsAssets(): Plugin {
  return {
    name: 'pdf-insight:pdfjs-assets',
    configureServer(server) {
      const urlPrefix = `${server.config.base}${URL_PREFIX}/`;
      server.middlewares.use((request, response, next) => {
        void serveAsset(urlPrefix, request, response, next);
      });
    },
    async generateBundle() {
      for (const { directory, file } of await listAssets()) {
        this.emitFile({
          type: 'asset',
          fileName: `${URL_PREFIX}/${directory}/${file}`,
          source: await readFile(path.join(pdfjsRoot, directory, file)),
        });
      }
    },
  };
}
