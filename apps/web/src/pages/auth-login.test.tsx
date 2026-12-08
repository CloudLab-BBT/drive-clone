// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from './LoginPage.tsx';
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

describe('Accesibilidad del login (O04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  describe('Formulario de Login (LoginPage)', () => {
    it('cumple con los requisitos de accesibilidad: labels asociados, atributos ARIA y navegación por teclado', async () => {
      vi.mocked(api.apiGetMe).mockRejectedValue(new Error('unauthenticated'));

      render(
        <MemoryRouter initialEntries={['/login']}>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </MemoryRouter>,
      );

      const usernameInput = screen.getByLabelText(/Nombre de usuario/i);
      const passwordInput = screen.getByLabelText(/Contraseña/i);
      const submitButton = screen.getByRole('button', { name: /Iniciar sesión/i });

      expect(usernameInput).toBeDefined();
      expect(passwordInput).toBeDefined();
      expect(usernameInput.getAttribute('id')).toBe('login-username');
      expect(passwordInput.getAttribute('id')).toBe('login-password');

      usernameInput.focus();
      expect(document.activeElement).toBe(usernameInput);

      await userEvent.tab();
      expect(document.activeElement).toBe(passwordInput);

      await userEvent.tab();
      expect(document.activeElement).toBe(submitButton);

      expect(usernameInput.getAttribute('aria-invalid')).toBe('false');
      expect(passwordInput.getAttribute('aria-invalid')).toBe('false');
    });

    it('muestra errores accesibles (role="alert" y aria-invalid) al fallar validación de cliente', async () => {
      vi.mocked(api.apiGetMe).mockRejectedValue(new Error('unauthenticated'));

      render(
        <MemoryRouter initialEntries={['/login']}>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </MemoryRouter>,
      );

      const usernameInput = screen.getByLabelText(/Nombre de usuario/i);
      const passwordInput = screen.getByLabelText(/Contraseña/i);
      const submitButton = screen.getByRole('button', { name: /Iniciar sesión/i });

      fireEvent.change(usernameInput, { target: { value: 'ab' } });
      fireEvent.change(passwordInput, { target: { value: 'corta123' } });
      fireEvent.click(submitButton);

      expect(usernameInput.getAttribute('aria-invalid')).toBe('true');
      expect(passwordInput.getAttribute('aria-invalid')).toBe('true');
      expect(usernameInput.getAttribute('aria-describedby')).toBe('login-username-error');
      expect(passwordInput.getAttribute('aria-describedby')).toBe('login-password-error');

      const userError = screen.getByText(
        /El nombre de usuario debe tener entre 3 y 32 caracteres/i,
      );
      const passError = screen.getByText(/La contraseña debe tener entre 15 y 128 caracteres/i);
      expect(userError.getAttribute('role')).toBe('alert');
      expect(passError.getAttribute('role')).toBe('alert');
    });

    it('muestra mensaje genérico seguro y accesible (role="alert" y aria-live="polite") cuando el servidor rechaza credenciales', async () => {
      vi.mocked(api.apiGetMe).mockRejectedValue(new Error('unauthenticated'));
      const error401 = new Error('Credenciales inválidas') as any;
      error401.status = 401;
      vi.mocked(api.apiLogin).mockRejectedValue(error401);

      render(
        <MemoryRouter initialEntries={['/login']}>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </MemoryRouter>,
      );

      const usernameInput = screen.getByLabelText(/Nombre de usuario/i);
      const passwordInput = screen.getByLabelText(/Contraseña/i);
      const submitButton = screen.getByRole('button', { name: /Iniciar sesión/i });

      fireEvent.change(usernameInput, { target: { value: 'usuario_valido' } });
      fireEvent.change(passwordInput, { target: { value: 'password-valido-15-chars' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        const alert = screen.getByRole('alert');
        expect(alert).toBeDefined();
        expect(alert.textContent).toBe('Credenciales inválidas');
        expect(alert.getAttribute('aria-live')).toBe('polite');
      });
    });
  });
});
