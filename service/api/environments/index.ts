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
export function environmentRoutes(app: FastifyInstance, environments: Environments) {
  app.post('/rook/environments/activate', async (request, reply) => {
    environments.activate(request.body, request.log);
    return reply.code(204).send();
  });
  app.post('/rook/environments/deactivate', async (request, reply) => {
    const body = fields(request.body, ['environment_id']);
    environments.deactivate(environmentId(body.environment_id), request.log);
    return reply.code(204).send();
  });
  app.get('/rook/environments', async request => {
    const query = fields(request.query, ['active', 'inactive']);
    return environments.list(flag(query.active, true), flag(query.inactive, false));
  });
  app.get('/rook/environments/detail', async (request, reply) => {
    const id = environmentId(fields(request.query, ['environment_id']).environment_id);
    const result = environments.detail(id);
    return result ?? reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Environment not found' } });
  });
}
