import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { expect, it, vi } from 'vitest';
import { config } from '../../platform/config.ts';
import { receiveFile } from './receive.ts';
import type { UploadRow } from './store.ts';

it('interrumpe la recepción al alcanzar diez minutos y elimina el temporal parcial', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'drive-o15-recepcion-'));
  const original = config.tempDir;
  config.tempDir = directory;
  const stream = new PassThrough();
  try {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const timer = vi.spyOn(globalThis, 'setTimeout');
    const upload = { tempKey: 'prueba.part', expectedSize: '20' } as UploadRow;
    const pending = receiveFile(stream, upload, 'prueba.txt').catch((error: unknown) => error);
    stream.write('texto de muestra');
    await new Promise<void>((resolve) => stream.once('resume', resolve));
    expect(timer).toHaveBeenCalledWith(expect.any(Function), 600_000);
    await vi.advanceTimersByTimeAsync(599_999);
    expect(stream.destroyed).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toMatchObject({ message: 'Tiempo máximo de recepción agotado' });
    expect(await readdir(directory)).toEqual([]);
  } finally {
    vi.restoreAllMocks();
    vi.useRealTimers();
    stream.destroy();
    config.tempDir = original;
    await rm(directory, { recursive: true, force: true });
  }
});
