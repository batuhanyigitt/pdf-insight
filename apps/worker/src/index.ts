import { handleRequest } from './app';
import type { Env } from './env';
import { errorResponse } from './http/responses';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await handleRequest(request, env);
    } catch (error) {
      // Log the error type only: messages may echo parts of the request (document text).
      console.error('Unhandled error', error instanceof Error ? error.name : typeof error);
      return errorResponse('INTERNAL_ERROR');
    }
  },
} satisfies ExportedHandler<Env>;
