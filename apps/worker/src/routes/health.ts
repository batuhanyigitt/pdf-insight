import { SCHEMA_VERSION, type HealthResponse } from '@pdf-insight/shared';

import { jsonResponse } from '../http/responses';

export function handleHealth(): Response {
  const body: HealthResponse = {
    status: 'ok',
    service: 'pdf-insight-api',
    schemaVersion: SCHEMA_VERSION,
  };
  return jsonResponse(body);
}
