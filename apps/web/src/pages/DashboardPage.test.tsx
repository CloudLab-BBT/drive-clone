// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { apiFetch } from '../api/client.ts';
import { DashboardPage } from './DashboardPage.tsx';

const { addFiles } = vi.hoisted(() => ({ addFiles: vi.fn() }));
vi.mock('../api/client.ts', () => ({ apiFetch: vi.fn() }));
vi.mock('../context/AuthContext.tsx', () => ({
  useAuth: () => ({ user: { id: 'u', username: 'ana', rootId: 'raiz' }, logout: vi.fn() }),
}));
vi.mock('./useUploadBatch.ts', () => ({
  useUploadBatch: () => ({ files: [], notice: '', addFiles, cancel: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('cambia de sección y sube a la carpeta abierta en Mis archivos', async () => {
  vi.mocked(apiFetch).mockImplementation(async (path) => {
    const items =
      path === '/api/v1/folders/raiz/children'
        ? [{ id: 'hija', name: 'Informes', kind: 'FOLDER', effectivePermission: 'OWNER' }]
        : [];
    return { items, nextCursor: null } as never;
  });
  const { container } = render(<DashboardPage />);
  const sections = screen.getByRole('navigation', { name: 'Secciones' });
  const tab = (name: string) => sections.querySelector(`button:nth-child(${name})`)!;
  expect(tab('1').getAttribute('aria-current')).toBe('page');
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir Informes' }));
  await screen.findByText('No hay archivos disponibles.');
  fireEvent.click(tab('2'));
  expect(screen.getByRole('region', { name: 'Compartidos conmigo' })).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Mis archivos' })).toBeNull();
  fireEvent.click(tab('3'));
  expect(screen.getByRole('heading', { name: 'Cuenta' })).toBeTruthy();
  expect(screen.getByText(/carpeta raíz está protegida/)).toBeTruthy();
  fireEvent.change(container.querySelector('#upload-files')!, {
    target: { files: [new File(['texto'], 'nota.txt')] },
  });
  expect(addFiles).toHaveBeenCalledWith(expect.anything(), 'hija');
  expect(tab('1').getAttribute('aria-current')).toBe('page');
});
