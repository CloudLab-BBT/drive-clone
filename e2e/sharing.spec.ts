import { expect, test, type Page } from '@playwright/test';
import { accountPage, closeAccounts } from './support/accounts.ts';
import { api } from './support/api.ts';

async function openSharedTab(page: Page) {
  await page
    .getByRole('navigation', { name: 'Secciones' })
    .getByRole('button', { name: 'Compartidos conmigo' })
    .click();
}

test('comparte sin exponer ancestros, limita READ y conserva permiso heredado al revocar', async ({
  browser,
}) => {
  const owner = await accountPage(browser, 'owner');
  const reader = await accountPage(browser, 'reader');
  const outsider = await accountPage(browser, 'outsider');
  const privateName = `privada-${Date.now()}`;
  const sharedName = `compartida-${Date.now()}`;
  const childName = `hija-${Date.now()}`;
  try {
    await owner.page.getByLabel('Nombre de la carpeta').fill(privateName);
    await owner.page.getByRole('button', { name: 'Crear carpeta' }).click();
    await owner.page.getByRole('button', { name: `Abrir ${privateName}` }).click();
    await owner.page.getByLabel('Nombre de la carpeta').fill(sharedName);
    await owner.page.getByRole('button', { name: 'Crear carpeta' }).click();
    await owner.page.getByRole('button', { name: `Abrir ${sharedName}` }).click();
    await owner.page.getByLabel('Nombre de la carpeta').fill(childName);
    await owner.page.getByRole('button', { name: 'Crear carpeta' }).click();
    await owner.page.getByRole('button', { name: 'Volver' }).click();
    await owner.page.getByRole('button', { name: `Compartir ${sharedName}` }).click();
    const parentDialog = owner.page.getByRole('dialog');
    await parentDialog.getByLabel('Nombre de usuario').fill(reader.username);
    await parentDialog.getByLabel('Permiso').selectOption('READ');
    await parentDialog.getByRole('button', { name: 'Guardar permiso' }).click();
    await parentDialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await owner.page.getByRole('button', { name: `Abrir ${sharedName}` }).click();
    await owner.page.getByRole('button', { name: `Compartir ${childName}` }).click();
    const childDialog = owner.page.getByRole('dialog');
    await childDialog.getByLabel('Nombre de usuario').fill(reader.username);
    await childDialog.getByLabel('Permiso').selectOption('EDIT');
    await childDialog.getByRole('button', { name: 'Guardar permiso' }).click();
    const rootChildren = (await api(owner.page, `/api/v1/folders/${owner.rootId}/children`)).body
      .items;
    const shared = rootChildren.find((item: { name: string }) => item.name === privateName);
    const sharedChildren = (await api(owner.page, `/api/v1/folders/${shared.id}/children`)).body
      .items;
    const sharedResource = sharedChildren.find(
      (item: { name: string }) => item.name === sharedName,
    );
    const child = (
      await api(owner.page, `/api/v1/folders/${sharedResource.id}/children`)
    ).body.items.find((item: { name: string }) => item.name === childName);
    expect((await api(reader.page, `/api/v1/folders/${sharedResource.id}/children`)).status).toBe(
      200,
    );
    expect((await api(outsider.page, `/api/v1/folders/${sharedResource.id}/children`)).status).toBe(
      404,
    );
    expect((await api(reader.page, `/api/v1/folders/${child.id}/children`)).status).toBe(200);
    expect((await api(outsider.page, `/api/v1/folders/${child.id}/children`)).status).toBe(404);
    await reader.page.reload();
    await openSharedTab(reader.page);
    const sharedSection = reader.page.getByRole('region', { name: 'Compartidos conmigo' });
    await sharedSection.getByRole('button', { name: `Abrir ${sharedName}` }).click();
    await sharedSection.getByRole('button', { name: `Abrir ${childName}` }).click();
    await expect(sharedSection.getByRole('button', { name: 'Crear carpeta' })).toHaveCount(0);
    await expect(sharedSection.getByRole('button', { name: 'Subir archivos' })).toHaveCount(0);
    await expect(sharedSection.locator('#upload-files')).toHaveCount(0);
    const denied = await api(reader.page, '/api/v1/folders', 'POST', {
      parentId: child.id,
      name: `denied-${Date.now()}`,
    });
    expect(denied.status).toBe(403);
    const deniedUpload = await api(reader.page, '/api/v1/uploads', 'POST', {
      parentId: child.id,
      name: `denied-${Date.now()}.txt`,
      size: 1,
    });
    expect(deniedUpload.status).toBe(403);
    await childDialog.getByRole('button', { name: `Revocar ${reader.username}` }).click();
    await expect(
      childDialog.getByRole('status').filter({ hasText: 'Conserva acceso heredado de lectura' }),
    ).toBeVisible();
    await reader.page.reload();
    await openSharedTab(reader.page);
    const inherited = reader.page.getByRole('region', { name: 'Compartidos conmigo' });
    await inherited.getByRole('button', { name: `Abrir ${sharedName}` }).click();
    await expect(inherited.getByText(privateName)).toHaveCount(0);
    await expect(inherited.getByRole('button', { name: `Renombrar ${childName}` })).toHaveCount(0);
    await expect(inherited.getByRole('button', { name: 'Crear carpeta' })).toHaveCount(0);
  } finally {
    await closeAccounts(owner, reader, outsider);
  }
});
