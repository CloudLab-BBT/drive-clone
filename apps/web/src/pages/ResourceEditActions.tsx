import { useRef, useState, type ReactNode } from 'react';
import { EditDialog } from './EditDialog.tsx';
import type { Deletion } from './DeletionNotice.tsx';
import type { Resource } from './useFilePage.ts';

export type Mode = 'rename' | 'delete';
export interface EditActionProps {
  resource: Resource;
  onRenamed: () => void;
  onDeleted: (deletion: Deletion, name: string) => void;
}

export function ResourceEditActions({
  resource,
  onRenamed,
  onDeleted,
  leading,
  trailing,
}: EditActionProps & { leading?: ReactNode; trailing?: ReactNode }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  if (resource.effectivePermission === 'READ')
    return (
      <span className="grp">
        {leading}
        {trailing}
      </span>
    );
  return (
    <>
      <span className="grp">
        {leading}
        <button
          type="button"
          className="lnk"
          aria-label={`Renombrar ${resource.name}`}
          onClick={(event) => {
            trigger.current = event.currentTarget;
            setMode('rename');
          }}
        >
          Renombrar
        </button>
        {trailing}
      </span>
      <button
        type="button"
        className="lnk danger"
        aria-label={`Eliminar ${resource.name}`}
        onClick={(event) => {
          trigger.current = event.currentTarget;
          setMode('delete');
        }}
      >
        Eliminar
      </button>
      {mode && (
        <EditDialog
          resource={resource}
          mode={mode}
          onRenamed={onRenamed}
          onDeleted={onDeleted}
          onClose={() => {
            setMode(null);
            trigger.current?.focus();
          }}
        />
      )}
    </>
  );
}
