// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DropZone, UploadButton } from './UploadControls.tsx';
import { UploadTray } from './UploadTray.tsx';

describe('controles de carga', () => {
  afterEach(() => {
    cleanup();
  });

  it('abre el selector múltiple desde el botón lateral', () => {
    const onSelect = vi.fn();
    const { container } = render(<UploadButton onSelect={onSelect} />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    expect(input.multiple).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Subir archivos' }));
    expect(click).toHaveBeenCalledOnce();
    fireEvent.change(input, { target: { files: [new File(['texto'], 'uno.txt')] } });
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('marca el arrastre y entrega los archivos soltados', () => {
    const onSelect = vi.fn();
    const { container } = render(
      <DropZone onSelect={onSelect}>
        <p>Listado</p>
      </DropZone>,
    );
    expect(screen.getByText(/Arrastra archivos sobre la lista/)).not.toBeNull();
    fireEvent.dragOver(screen.getByLabelText('Zona para arrastrar y soltar archivos'));
    expect(container.querySelector('.is-dragging')).not.toBeNull();
    const files = [new File(['%PDF'], 'uno.pdf')];
    fireEvent.drop(container.querySelector('.upload-dropzone')!, { dataTransfer: { files } });
    expect(container.querySelector('.is-dragging')).toBeNull();
    expect(onSelect).toHaveBeenCalledWith(files);
  });

  it('resume la cola y permite cancelar una carga activa', () => {
    const cancel = vi.fn(async () => {});
    const sending = {
      id: 'a',
      name: 'video.mp4',
      size: 10,
      progress: 40,
      status: 'SENDING',
      uploadId: 'u1',
    };
    const done = { ...sending, id: 'b', name: 'foto.png', status: 'COMPLETED', progress: 100 };
    const failed = { ...sending, id: 'c', name: 'app.exe', error: 'Formato no admitido' };
    render(<UploadTray files={[sending, done, failed]} notice="" cancel={cancel} />);
    expect(screen.getByText('1 en curso · 1 lista · 1 con error')).not.toBeNull();
    const list = screen.getByRole('list', { name: 'Estado de los archivos seleccionados' });
    expect(list.querySelectorAll('li')).toHaveLength(3);
    expect(screen.getByRole('alert').textContent).toBe('Formato no admitido');
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar video.mp4' }));
    expect(cancel).toHaveBeenCalledWith(sending);
    fireEvent.click(screen.getByRole('button', { name: /Cargas/ }));
    expect(screen.getByRole('button', { name: /Cargas/ }).getAttribute('aria-expanded')).toBe(
      'false',
    );
  });
});
