export type JsonBodyResult =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly code: 'PAYLOAD_TOO_LARGE' | 'INVALID_REQUEST' };

export function isJsonContentType(contentType: string | null): boolean {
  return contentType?.split(';')[0]?.trim().toLowerCase() === 'application/json';
}

/**
 * Reads and parses a JSON body while enforcing a byte limit. Bytes are counted as they
 * stream in, so a client cannot bypass the limit by omitting or faking Content-Length.
 */
export async function readJsonBody(request: Request, maxBytes: number): Promise<JsonBodyResult> {
  const declaredLength = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    return { ok: false, code: 'PAYLOAD_TOO_LARGE' };
  }
  if (request.body === null) {
    return { ok: false, code: 'INVALID_REQUEST' };
  }

  const limiter = createByteLimiter(maxBytes);
  let text: string;
  try {
    text = await new Response(request.body.pipeThrough(limiter.stream)).text();
  } catch {
    return { ok: false, code: limiter.exceeded() ? 'PAYLOAD_TOO_LARGE' : 'INVALID_REQUEST' };
  }

  try {
    const value: unknown = JSON.parse(text);
    return { ok: true, value };
  } catch {
    return { ok: false, code: 'INVALID_REQUEST' };
  }
}

interface ByteLimiter {
  readonly stream: TransformStream<Uint8Array, Uint8Array>;
  readonly exceeded: () => boolean;
}

function createByteLimiter(maxBytes: number): ByteLimiter {
  let receivedBytes = 0;
  let limitExceeded = false;
  const stream = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      receivedBytes += chunk.byteLength;
      if (receivedBytes > maxBytes) {
        limitExceeded = true;
        controller.error(new RangeError('Request body exceeds the size limit'));
        return;
      }
      controller.enqueue(chunk);
    },
  });
  return { stream, exceeded: () => limitExceeded };
}
