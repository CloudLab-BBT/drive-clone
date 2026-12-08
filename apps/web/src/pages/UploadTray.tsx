import { useState } from 'react';
import type { BatchFile } from './useUploadBatch.ts';
import './UploadTray.css';

const labels: Record<string, string> = {
  COMPLETED: 'Almacenamiento completado: disponible en S3.',
  QUEUED: 'Envío HTTP completado: archivo subido y encolado.',
  WAITING: 'En espera de envío',
  RESERVING: 'Reservando carga',
  SENDING: 'Envío HTTP en curso',
  CREATED: 'Preparando carga',
  RECEIVING: 'Recibiendo archivo',
  PROCESSING: 'Procesando y almacenando',
  CANCEL_REQUESTED: 'Cancelación solicitada',
  CANCELLED: 'Carga cancelada',
  FAILED: 'La carga falló',
};
const cancellable = new Set(['SENDING', 'CREATED', 'RECEIVING', 'QUEUED', 'PROCESSING']);

function tone(file: BatchFile) {
  if (file.error || file.status === 'FAILED') return 'err';
  if (file.status === 'COMPLETED') return 'ok';
  if (file.status === 'CANCELLED' || file.status === 'CANCEL_REQUESTED') return 'off';
  return 'run';
}

function summary(files: BatchFile[]) {
  const count = (kind: string) => files.filter((file) => tone(file) === kind).length;
  const running = count('run');
  const done = count('ok');
  const failed = count('err');
  return [
    running && `${running} en curso`,
    done && `${done} ${done === 1 ? 'lista' : 'listas'}`,
    failed && `${failed} con error`,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function UploadTray({
  files,
  notice,
  cancel,
}: {
  files: BatchFile[];
  notice: string;
  cancel: (file: BatchFile) => Promise<void>;
}) {
  const [open, setOpen] = useState(true);
  if (!files.length && !notice) return null;
  return (
    <aside className={`tray${open ? '' : ' is-closed'}`} aria-label="Cargas">
      <button
        type="button"
        className="tray-head"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>Cargas</span>
        <span className="tray-sum">{summary(files)}</span>
        <span className="chev" aria-hidden="true">
          ▾
        </span>
      </button>
      <div className="tray-body">
        {notice && (
          <p role="alert" className="tray-notice">
            {notice}
          </p>
        )}
        <ul className="queue" aria-label="Estado de los archivos seleccionados">
          {files.map((file) => (
            <li key={file.id} className={`q ${tone(file)}`}>
              <span className="q-name">{file.name}</span>
              {file.uploadId && cancellable.has(file.status) && (
                <button
                  type="button"
                  className="btn btn-small"
                  aria-label={`Cancelar ${file.name}`}
                  onClick={() => void cancel(file)}
                >
                  Cancelar
                </button>
              )}
              <span className="q-state" role={file.error ? 'alert' : 'status'}>
                {file.error ?? labels[file.status] ?? file.status}
              </span>
              <progress
                className="q-bar"
                value={file.progress}
                max={100}
                aria-label={`Progreso de ${file.name}`}
              />
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
