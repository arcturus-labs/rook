import type { FastifyInstance } from 'fastify';
import type { Environments } from '../../services/environment/index.js';
import { environmentId, InputError, keys, object } from '../../services/environment/validation.js';

function fields(value: unknown, allowed: string[]) {
  if (!object(value)) throw new InputError('Expected an object');
  keys(value, allowed);
  return value;
}
function flag(value: unknown, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (value !== 'true' && value !== 'false') throw new InputError('Expected true or false');
  return value === 'true';
}
// Windows are converted to milliseconds, so keep the product inside safe-integer
// arithmetic. An absent value means the configured activation TTL.
const maxWindowSeconds = Math.floor(Number.MAX_SAFE_INTEGER / 1000);
function seconds(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) throw new InputError('Expected whole seconds');
  const parsed = Number(value);
  if (parsed < 1 || parsed > maxWindowSeconds) throw new InputError('Expected whole seconds');
  return parsed;
}
export function environmentRoutes(app: FastifyInstance, environments: Environments) {
  // Activation always answers 200 with the packages to inject into the reported
  // surface, empty when no artifact store binds anything to that identity.
  app.post('/rook/environments/activate', async request => environments.activate(request.body, request.log));
  app.put('/rook/environments/activate', async request => environments.activate(request.body, request.log, 'merge'));
  app.get('/rook/environments', async request => {
    const query = fields(request.query, ['active_within_seconds', 'has_artifacts']);
    return environments.list(seconds(query.active_within_seconds), flag(query.has_artifacts, false));
  });
  app.get('/rook/environments/detail', async (request, reply) => {
    const id = environmentId(fields(request.query, ['environment_id']).environment_id);
    const result = environments.detail(id);
    return result ?? reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Environment not found' } });
  });
}
