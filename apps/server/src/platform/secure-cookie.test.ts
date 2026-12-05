import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.ts';
import { closeClients } from './clients.ts';
import { authConfig } from './auth-config.ts';

describe('cabeceras de sesión de O15', () => {
  afterAll(closeClients);

  it('emite Secure, HttpOnly y SameSite=Lax al recibir HTTPS del proxy', async () => {
    const previous = authConfig.cookieSecure;
    authConfig.cookieSecure = true;
    const store = {
      get(_id: string, callback: (error: null, data: null) => void) {
        callback(null, null);
      },
      set(_id: string, _session: unknown, callback: () => void) {
        callback();
      },
      compareAndSet(
        _id: string,
        _expected: unknown,
        _next: unknown,
        callback: (error: null, saved: boolean) => void,
      ) {
        callback(null, true);
      },
      destroy(_id: string, callback: () => void) {
        callback();
      },
    };
    const app = await buildApp({
      sessionStore: store,
      sessionSecret: 'secreto-sintetico-o15-pruebas-https',
    });
    try {
      const response = await app.inject({
        url: '/api/v1/auth/csrf',
        headers: {
          'x-forwarded-proto': 'https',
        },
      });
      expect(response.statusCode).toBe(200);
      const cookie = String(response.headers['set-cookie']);
      for (const attribute of ['Secure', 'HttpOnly', 'SameSite=Lax'])
        expect(cookie).toContain(attribute);
      expect(response.headers['strict-transport-security']).toBeTruthy();
      expect(response.headers['x-content-type-options']).toBe('nosniff');
    } finally {
      authConfig.cookieSecure = previous;
      await app.close();
    }
  });
});
