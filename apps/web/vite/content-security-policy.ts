import type { Plugin } from 'vite';

/**
 * Adds a Content-Security-Policy to the production build. GitHub Pages cannot send response
 * headers, so the policy goes into a <meta> tag. It allows only the app's own files, the
 * analysis API (VITE_API_URL) and WebAssembly (PDF.js image decoders, Tesseract OCR).
 * The dev server is left without a policy, because Vite's hot reload injects inline scripts.
 */
export function contentSecurityPolicy(apiUrl: string | undefined): Plugin {
  return {
    name: 'pdf-insight:content-security-policy',
    apply: 'build',
    transformIndexHtml() {
      const policy = buildPolicy(apiUrl);
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export function buildPolicy(apiUrl: string | undefined): string {
  const apiOrigin = toOrigin(apiUrl);
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'wasm-unsafe-eval'"],
    // Tesseract starts its worker from a blob: URL that imports the self-hosted worker script.
    'worker-src': ["'self'", 'blob:'],
    'connect-src': ["'self'", ...(apiOrigin === null ? [] : [apiOrigin])],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'", 'data:'],
    'style-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ');
}

function toOrigin(url: string | undefined): string | null {
  if (url === undefined || url.trim() === '') {
    return null;
  }
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}
