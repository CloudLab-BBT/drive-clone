import { expect, test } from '@playwright/test';
import { accountPage, closeAccounts } from './support/accounts.ts';
import { api } from './support/api.ts';
import { failNewDeletionsBeforeWorker } from './support/deletions.ts';

test('crea y navega carpetas, protege raíz, renombra y completa borrado recursivo', async ({
  browser,
}) => {
  const owner = await accountPage(browser, 'owner');
  const requests: string[] = [];
  owner.page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  const parent = `carpeta-${Date.now()}`;
  const child = `hija-${Date.now()}`;
  try {
    const rootEdit = await api(owner.page, `/api/v1/resources/${owner.rootId}`, 'PATCH', {
      name: 'otra-raiz',
    });
    expect(rootEdit.status).toBe(403);
    await owner.page.getByLabel('Nombre de la carpeta').fill(parent);
    await owner.page.getByRole('button', { name: 'Crear carpeta' }).click();
    await expect(owner.page.getByRole('button', { name: `Abrir ${parent}` })).toBeVisible();
    await owner.page.getByRole('button', { name: `Abrir ${parent}` }).click();
    await owner.page.getByLabel('Nombre de la carpeta').fill(child);
    await owner.page.getByRole('button', { name: 'Crear carpeta' }).click();
    await owner.page.getByRole('button', { name: `Renombrar ${child}` }).click();
    const dialog = owner.page.getByRole('dialog');
    await dialog.getByLabel('Nuevo nombre').fill(`${child}-renombrada`);
    await dialog.getByRole('button', { name: 'Guardar nombre' }).click();
    await expect(
      owner.page.getByRole('button', { name: `Abrir ${child}-renombrada` }),
    ).toBeVisible();
    await owner.page.getByRole('button', { name: 'Volver' }).click();
    await owner.page.getByRole('button', { name: `Eliminar ${parent}` }).click();
    await expect(owner.page.getByText(/Se eliminará la carpeta y todo su contenido/)).toBeVisible();
    await owner.page.getByRole('button', { name: 'Confirmar eliminación' }).click();
    await expect(
      owner.page
        .getByRole('status')
        .filter({ hasText: /Eliminación pendiente|Eliminación fallida/ }),
    ).toBeVisible();
    await expect(
      owner.page.getByRole('status').filter({ hasText: 'Eliminación completada' }),
    ).toBeVisible({ timeout: 45_000 });
    expect(requests.some((path) => /^\/api\/v1\/deletions\/[^/]+$/.test(path))).toBe(true);
    await expect(owner.page.getByRole('button', { name: `Abrir ${parent}` })).toHaveCount(0);
  } finally {
    await closeAccounts(owner);
  }
});

test('cancela una carga desde la interfaz mientras se envía al servidor', async ({ browser }) => {
  const owner = await accountPage(browser, 'owner');
  const session = await owner.page.context().newCDPSession(owner.page);
  const name = `cancelar-${Date.now()}.txt`;
  try {
    await session.send('Network.enable');
    await session.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 50,
      downloadThroughput: 1024 * 1024,
      uploadThroughput: 32 * 1024,
    });
    await owner.page.locator('#upload-files').setInputFiles({
      name,
      mimeType: 'text/plain',
      buffer: Buffer.alloc(64 * 1024, 'x'),
    });
    const cancel = owner.page.getByRole('button', { name: `Cancelar ${name}` });
    await expect(cancel).toBeVisible();
    await cancel.click();
    const row = owner.page
      .getByRole('list', { name: 'Estado de los archivos seleccionados' })
      .getByRole('listitem')
      .filter({ hasText: name });
    await expect(
      row.getByRole('status').filter({ hasText: /Cancelación solicitada|Carga cancelada/ }),
    ).toBeVisible();
  } finally {
    await session.detach();
    await closeAccounts(owner);
  }
});

test('muestra el aviso de error cuando el borrado queda FAILED', async ({ browser }) => {
  const owner = await accountPage(browser, 'owner');
  const folder = `fallo-${Date.now()}`;
  let restoreFailure: (() => Promise<void>) | undefined;
  try {
    restoreFailure = await failNewDeletionsBeforeWorker();
    await owner.page.getByLabel('Nombre de la carpeta').fill(folder);
    await owner.page.getByRole('button', { name: 'Crear carpeta' }).click();
    await expect(owner.page.getByRole('button', { name: `Abrir ${folder}` })).toBeVisible();
    await owner.page.getByRole('button', { name: `Eliminar ${folder}` }).click();
    const responsePromise = owner.page.waitForResponse(
      (candidate) =>
        candidate.request().method() === 'DELETE' &&
        new URL(candidate.url()).pathname.startsWith('/api/v1/resources/'),
    );
    await owner.page.getByRole('button', { name: 'Confirmar eliminación' }).click();
    const response = await responsePromise;
    expect(response.status()).toBe(202);
    const { deletion } = await response.json();
    expect(deletion.status).toBe('PENDING');
    await expect(
      owner.page.getByRole('alert').filter({
        hasText: 'Eliminación fallida. El recurso sigue inaccesible y requiere revisión.',
      }),
    ).toBeVisible();
  } finally {
    try {
      await restoreFailure?.();
    } finally {
      await closeAccounts(owner);
    }
  }
});
