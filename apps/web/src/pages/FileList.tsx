import { useEffect, useRef, useState } from 'react';
import { useFilePage, type Resource } from './useFilePage.ts';
import { FolderForm } from './FolderForm.tsx';
import { DropZone } from './UploadControls.tsx';
import { download } from './downloadFile.ts';
import { ResourceRow } from './ResourceRow.tsx';
import { DeletionNotice, type Deletion } from './DeletionNotice.tsx';
import { LocationHeader, type Location } from './LocationHeader.tsx';
import './FileList.css';

export function FileList({
  rootId,
  title,
  manageFolders,
  reload = 0,
  onLocation,
  onDropFiles,
}: {
  rootId?: string;
  title: string;
  manageFolders?: boolean;
  reload?: number;
  onLocation?: (folderId: string | undefined) => void;
  onDropFiles?: (selection: globalThis.FileList | null) => void;
}) {
  const [path, setPath] = useState<Location[]>(rootId ? [{ id: rootId, name: title }] : []);
  const folderId = path.at(-1)?.id;
  const endpoint = folderId ? `/api/v1/folders/${folderId}/children` : '/api/v1/shared';
  const trail = rootId ? path : [{ id: 'shared-root', name: title }, ...path];
  const offset = rootId ? 0 : 1;

  const { items, cursor, loading, error, setError, invalidate, refresh, more } =
    useFilePage(endpoint);
  const latestRefresh = useRef(refresh);
  useEffect(() => {
    latestRefresh.current = refresh;
  });
  useEffect(() => {
    if (reload) latestRefresh.current();
  }, [reload]);
  useEffect(() => {
    onLocation?.(folderId);
  }, [folderId, onLocation]);

  const [deletions, setDeletions] = useState<{ job: Deletion; name: string }[]>([]);
  function track(job: Deletion, name: string) {
    setDeletions((current) => [...current.filter((item) => item.job.id !== job.id), { job, name }]);
    refresh();
  }
  const heading = useRef<HTMLHeadingElement>(null);
  function move(next: (current: Location[]) => Location[]) {
    invalidate();
    heading.current?.focus();
    setPath(next);
  }

  async function save(file: Resource) {
    setError(null);
    try {
      await download(file);
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  const listing =
    items.length > 0 ? (
      <table className="files">
        <thead>
          <tr>
            <th scope="col">Nombre</th>
            <th scope="col" className="num">
              Tamaño
            </th>
            <th scope="col">Acceso</th>
            <th scope="col" className="act-h">
              Acciones
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <ResourceRow
              key={item.id}
              item={item}
              ownList={manageFolders}
              open={() => move((current) => [...current, { id: item.id, name: item.name }])}
              save={() => void save(item)}
              refresh={refresh}
              track={track}
            />
          ))}
        </tbody>
      </table>
    ) : (
      !loading && !error && <p className="empty">No hay archivos disponibles.</p>
    );

  return (
    <section className="view" aria-label={title}>
      <LocationHeader
        trail={trail}
        summary={rootId ? 'Tu carpeta raíz' : 'Archivos que otras personas compartieron contigo'}
        heading={heading}
        go={(index) => move((current) => current.slice(0, index + 1 - offset))}
        back={
          path.length > (rootId ? 1 : 0) ? () => move((current) => current.slice(0, -1)) : undefined
        }
      >
        {manageFolders && folderId && (
          <FolderForm key={folderId} parentId={folderId} onCreated={refresh} />
        )}
      </LocationHeader>
      <div className="toolbar">
        <button type="button" className="lnk" onClick={refresh}>
          Actualizar
        </button>
        {loading && items.length === 0 && <p role="status">Cargando archivos…</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      {deletions.length > 0 && (
        <ul className="notices" aria-label="Eliminaciones solicitadas">
          {deletions.map(({ job, name }) => (
            <DeletionNotice
              key={job.id}
              initial={job}
              name={name}
              dismiss={() =>
                setDeletions((items) => items.filter((item) => item.job.id !== job.id))
              }
            />
          ))}
        </ul>
      )}
      {onDropFiles ? (
        <DropZone onSelect={onDropFiles}>{listing}</DropZone>
      ) : (
        <div className="listing">{listing}</div>
      )}
      {cursor && (
        <button type="button" className="btn more" disabled={loading} onClick={() => void more()}>
          Más archivos
        </button>
      )}
    </section>
  );
}
