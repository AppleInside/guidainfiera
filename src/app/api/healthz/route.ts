import { HealthCheckResponse } from '@workspace/api-zod';
import { json } from '@/server/lib/http';

export function GET() {
  return json(HealthCheckResponse.parse({ status: 'ok' }));
}
