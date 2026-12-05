import fastifyRateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';
import { createRequireAuth } from '../modules/identity/auth-hooks.ts';
import { AppError } from '../modules/identity/errors.ts';
import type { IdentityService } from '../modules/identity/identity-service.ts';

const limitError = () =>
  new AppError('RATE_LIMITED', 'Demasiadas solicitudes, intente más tarde', 429);

export async function registerRequestLimits(
  app: FastifyInstance,
  identity: IdentityService,
  enabled: boolean,
) {
  const authenticate = createRequireAuth(identity);
  if (enabled) {
    await app.register(fastifyRateLimit, { global: false, errorResponseBuilder: limitError });
  }
  const check = enabled
    ? app.createRateLimit({
        max: 120,
        timeWindow: '1 minute',
        keyGenerator: (request) => request.user!.id,
      })
    : undefined;
  app.decorate('requireAuth', async (request, reply) => {
    await authenticate(request, reply);
    const result = await check?.(request);
    if (result && !result.isAllowed && result.isExceeded) throw limitError();
  });
}
