import { ShareAction } from './ShareAction.tsx';
import { ResourceEditActions } from './ResourceEditActions.tsx';
import type { Deletion } from './DeletionNotice.tsx';
import type { Resource } from './useFilePage.ts';

const access: Record<Resource['effectivePermission'], string> = {
  OWNER: 'Propietario',
  EDIT: 'Edición',
  READ: 'Lectura',
};

function tag(item: Resource) {
  if (item.kind === 'FOLDER') return 'CARPETA';
  const dot = item.name.lastIndexOf('.');
  return dot > 0 ? item.name.slice(dot + 1, dot + 6).toUpperCase() : 'ARCHIVO';
}

export function formatSize(size?: number) {
  if (size === undefined) return '—';
  if (size < 1024) return `${size} B`;
  const units = ['KiB', 'MiB', 'GiB'];
  let value = size / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = value < 10 ? 1 : 0;
  return `${value.toLocaleString('es-CL', { maximumFractionDigits: digits })} ${units[unit]}`;
}

export function ResourceRow({
  item,
  ownList,
  open,
  save,
  refresh,
  track,
}: {
  item: Resource;
  ownList?: boolean;
  open: () => void;
  save: () => void;
  refresh: () => void;
  track: (job: Deletion, name: string) => void;
}) {
  const folder = item.kind === 'FOLDER';
  return (
    <tr>
      <td className="name">
        <span className={folder ? 'tag t-dir' : 'tag'}>{tag(item)}</span>
        {folder ? (
          <button type="button" className="open" aria-label={`Abrir ${item.name}`} onClick={open}>
            {item.name}
          </button>
        ) : (
          <span>{item.name}</span>
        )}
      </td>
      <td className="num">{folder ? '—' : formatSize(item.size)}</td>
      <td className="perm">{access[item.effectivePermission]}</td>
      <td className="act">
        <ResourceEditActions
          resource={item}
          onRenamed={refresh}
          onDeleted={track}
          leading={
            !folder && (
              <button
                type="button"
                className="lnk"
                aria-label={`Descargar ${item.name}`}
                onClick={save}
              >
                Descargar
              </button>
            )
          }
          trailing={
            ownList && item.effectivePermission === 'OWNER' && <ShareAction resource={item} />
          }
        />
      </td>
    </tr>
  );
}
