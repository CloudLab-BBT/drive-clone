import Fastify from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { AppError } from '../modules/identity/errors.ts';
import { setAppErrorHandler } from './error-handler.ts';

function failingApp(error: Error) {
  const app = Fastify();
  setAppErrorHandler(app);
  app.get('/fallo', async () => {
    throw error;
  });
  app.post('/eco', async (request) => request.body);
  return app;
}

function withStatus(message: string, statusCode: number) {
  return Object.assign(new Error(message), { statusCode });
}

describe('manejador de errores HTTP', () => {
  let app: ReturnType<typeof failingApp> | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('conserva el código de un error de aplicación', async () => {
    app = failingApp(new AppError('FORBIDDEN', 'Acción no permitida', 403));
    const response = await app.inject({ method: 'GET', url: '/fallo' });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ code: 'FORBIDDEN', message: 'Acción no permitida' });
  });

  it('usa INVALID_INPUT para un 400 de Fastify, como un cuerpo JSON vacío', async () => {
    app = failingApp(new Error('sin uso'));
    const response = await app.inject({
      method: 'POST',
      url: '/eco',
      headers: { 'content-type': 'application/json' },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: 'INVALID_INPUT', message: 'Solicitud inválida' });
  });

  it('usa RESOURCE_UNAVAILABLE para un 404 lanzado sin código propio', async () => {
    app = failingApp(withStatus('detalle interno', 404));
    const response = await app.inject({ method: 'GET', url: '/fallo' });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
    expect(response.body).not.toContain('detalle interno');
  });

  it('oculta el detalle de un error interno', async () => {
    app = failingApp(new Error('conexión rechazada en 10.0.0.5'));
    const response = await app.inject({ method: 'GET', url: '/fallo' });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toMatchObject({ code: 'INTERNAL_ERROR' });
    expect(response.body).not.toContain('10.0.0.5');
  });
});
