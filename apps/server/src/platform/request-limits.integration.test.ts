import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app.ts';
import { closeClients } from './clients.ts';
import { folderSession } from '../modules/folders/folder-session.fixture.ts';

describe('límites HTTP de O15', () => {
  let app: FastifyInstance;
  beforeAll(async () => {
    app = await buildApp();
  });
  afterAll(async () => {
    await app.close();
    await closeClients();
  });

  it('limita a 120 solicitudes autenticadas por usuario en rutas distintas', async () => {
    const first = await folderSession(app);
    const second = await folderSession(app);
    for (let count = 0; count < 60; count++) {
      expect((await first.list(first.rootId)).statusCode).toBe(200);
      const result = await app.inject({ url: '/api/v1/auth/me', headers: first.headers });
      expect(result.statusCode).toBe(200);
    }
    const limited = await first.list(first.rootId);
    expect(limited.statusCode).toBe(429);
    expect(limited.json().code).toBe('RATE_LIMITED');
    expect((await second.list(second.rootId)).statusCode).toBe(200);
  }, 12_000);

  it.each([
    ['login', 10, '192.0.2.20'],
    ['register', 5, '192.0.2.30'],
  ] as const)(
    'aplica el límite de %s en el mismo origen de red',
    async (operation, max, remoteAddress) => {
      const endpoint = `/api/v1/auth/${operation}`;
      const payload = { username: 'usuario', password: 'contraseña sintética de prueba' };
      for (let attempt = 0; attempt < max; attempt++) {
        const result = await app.inject({ method: 'POST', url: endpoint, remoteAddress, payload });
        expect([result.statusCode, result.json().code]).toEqual([403, 'CSRF_INVALID']);
      }
      const result = await app.inject({ method: 'POST', url: endpoint, remoteAddress, payload });
      expect([result.statusCode, result.json().code]).toEqual([429, 'RATE_LIMITED']);
    },
  );
});
