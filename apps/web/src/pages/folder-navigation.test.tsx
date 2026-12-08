// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { apiFetch } from '../api/client.ts';
import { FileList } from './FileList.tsx';

vi.mock('../api/client.ts', () => ({ apiFetch: vi.fn() }));
vi.mock('../context/AuthContext.tsx', () => ({ useAuth: () => ({ user: { rootId: 'raiz' } }) }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('crea en la ubicación abierta, informa el destino de carga y permite volver a la raíz', async () => {
  const created = vi.fn();
  vi.mocked(apiFetch).mockImplementation(async (path, options) => {
    if (path === '/api/v1/folders') {
      created(JSON.parse(options!.body as string));
      return { resource: {} } as never;
    }
    const items =
      path === '/api/v1/folders/raiz/children'
        ? [{ id: 'hija', name: 'Documentos', kind: 'FOLDER', effectivePermission: 'OWNER' }]
        : [];
    return { items, nextCursor: null } as never;
  });
  const located = vi.fn();
  render(<FileList rootId="raiz" title="Mi unidad" manageFolders onLocation={located} />);
  expect(located).toHaveBeenLastCalledWith('raiz');
  const open = await screen.findByRole('button', { name: 'Abrir Documentos' });
  open.focus();
  expect(document.activeElement).toBe(open);
  fireEvent.click(open);
  expect(screen.getByRole('navigation', { name: 'Ubicación actual' }).textContent).toContain(
    'Documentos',
  );
  await screen.findByText('No hay archivos disponibles.');
  fireEvent.change(screen.getByRole('textbox', { name: 'Nombre de la carpeta' }), {
    target: { value: '  Nueva  ' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Crear carpeta' }));
  await screen.findByText('Carpeta creada');
  expect(created).toHaveBeenCalledWith({ parentId: 'hija', name: 'Nueva' });
  expect(located).toHaveBeenLastCalledWith('hija');
  fireEvent.click(screen.getByRole('button', { name: 'Mi unidad' }));
  expect(await screen.findByRole('button', { name: 'Abrir Documentos' })).toBeTruthy();
});
