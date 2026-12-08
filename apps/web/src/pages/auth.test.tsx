// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RegisterPage } from './RegisterPage.tsx';
import { ProtectedRoute } from '../components/ProtectedRoute.tsx';
import { AuthProvider } from '../context/AuthContext.tsx';

vi.mock('../api/client.ts', () => ({
  apiGetMe: vi.fn(),
  apiLogin: vi.fn(),
  apiRegister: vi.fn(),
  apiLogout: vi.fn(),
  fetchCsrfToken: vi.fn().mockResolvedValue('test-csrf-token'),
  clearCsrfToken: vi.fn(),
}));

import * as api from '../api/client.ts';

describe('Accesibilidad del registro y rutas protegidas (O04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  describe('Formulario de Registro (RegisterPage)', () => {
    it('cumple con accesibilidad y muestra textos de ayuda asociados por aria-describedby', async () => {
      vi.mocked(api.apiGetMe).mockRejectedValue(new Error('unauthenticated'));

      render(
        <MemoryRouter initialEntries={['/register']}>
          <AuthProvider>
            <RegisterPage />
          </AuthProvider>
        </MemoryRouter>,
      );

      const usernameInput = screen.getByLabelText(/Nombre de usuario/i);
      const passwordInput = screen.getByLabelText(/Contraseña/i);

      expect(usernameInput.getAttribute('aria-describedby')).toContain('register-username-help');
      expect(passwordInput.getAttribute('aria-describedby')).toContain('register-password-help');

      const userHelp = screen.getByText(/3 a 32 caracteres ASCII/i);
      const passHelp = screen.getByText(/15 a 128 caracteres. Se admiten frases de paso/i);
      expect(userHelp).toBeDefined();
      expect(passHelp).toBeDefined();
    });

    it('valida cliente de forma inmediata rechazando nombres de usuario que no inicien con letra', async () => {
      vi.mocked(api.apiGetMe).mockRejectedValue(new Error('unauthenticated'));

      render(
        <MemoryRouter initialEntries={['/register']}>
          <AuthProvider>
            <RegisterPage />
          </AuthProvider>
        </MemoryRouter>,
      );

      const usernameInput = screen.getByLabelText(/Nombre de usuario/i);
      const passwordInput = screen.getByLabelText(/Contraseña/i);
      const submitButton = screen.getByRole('button', { name: /Registrarse/i });

      fireEvent.change(usernameInput, { target: { value: '123usuario' } });
      fireEvent.change(passwordInput, { target: { value: 'frase de paso valida 123' } });
      fireEvent.click(submitButton);

      expect(usernameInput.getAttribute('aria-invalid')).toBe('true');
      expect(screen.getByText(/Debe iniciar con una letra/i)).toBeDefined();
    });
  });

  describe('Protección de Rutas (ProtectedRoute)', () => {
    it('muestra indicador accesible de carga (role="status" aria-live="polite") mientras consulta sesión', () => {
      vi.mocked(api.apiGetMe).mockReturnValue(new Promise(() => {}));

      render(
        <MemoryRouter initialEntries={['/']}>
          <AuthProvider>
            <ProtectedRoute>
              <div>Contenido Secreto</div>
            </ProtectedRoute>
          </AuthProvider>
        </MemoryRouter>,
      );

      const status = screen.getByRole('status');
      expect(status).toBeDefined();
      expect(status.getAttribute('aria-live')).toBe('polite');
      expect(screen.queryByText('Contenido Secreto')).toBeNull();
    });

    it('redirige al login cuando no hay sesión autenticada', async () => {
      vi.mocked(api.apiGetMe).mockRejectedValue(new Error('unauthenticated'));

      render(
        <MemoryRouter initialEntries={['/']}>
          <AuthProvider>
            <Routes>
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <div>Contenido Secreto</div>
                  </ProtectedRoute>
                }
              />
              <Route path="/login" element={<div>Vista de Login</div>} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByText('Vista de Login')).toBeDefined();
        expect(screen.queryByText('Contenido Secreto')).toBeNull();
      });
    });

    it('renderiza la vista privada si el usuario está autenticado', async () => {
      vi.mocked(api.apiGetMe).mockResolvedValue({
        user: { id: 'uuid-1', username: 'juan', rootId: 'root-1' },
      });

      render(
        <MemoryRouter initialEntries={['/']}>
          <AuthProvider>
            <ProtectedRoute>
              <div>Mi Unidad Privada</div>
            </ProtectedRoute>
          </AuthProvider>
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByText('Mi Unidad Privada')).toBeDefined();
      });
    });
  });
});
