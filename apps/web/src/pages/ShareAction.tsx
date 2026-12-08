import { useEffect, useId, useRef, useState } from 'react';
import { permissionLabel, useShares, type Permission } from './useShares.ts';

export function ShareAction({ resource }: { resource: { id: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="lnk"
        aria-label={`Compartir ${resource.name}`}
        onClick={() => setOpen(true)}
      >
        Compartir
      </button>
      {open && (
        <ShareDialog
          resource={resource}
          onClose={() => {
            setOpen(false);
            trigger.current?.focus();
          }}
        />
      )}
    </>
  );
}

function ShareDialog({
  resource,
  onClose,
}: {
  resource: { id: string; name: string };
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const label = useId();
  const [username, setUsername] = useState('');
  const [permission, setPermission] = useState<Permission>('READ');
  const { page, notice, error, busy, grant, revoke, more } = useShares(resource.id);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog className="dialog" ref={dialog} aria-labelledby={label} onClose={onClose}>
      <h2 id={label}>Compartir {resource.name}</h2>
      <div className="d-body">
        <form
          className="d-row"
          onSubmit={(event) => {
            event.preventDefault();
            void grant(username.trim(), permission);
          }}
        >
          <label className="fld grow">
            Nombre de usuario
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </label>
          <label className="fld">
            Permiso
            <select
              value={permission}
              onChange={(event) => setPermission(event.target.value as Permission)}
            >
              <option value="READ">Lectura</option>
              <option value="EDIT">Edición</option>
            </select>
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy || !username.trim()}>
            Guardar permiso
          </button>
        </form>
        <p className="d-help">
          Lectura permite ver y descargar. Edición además permite renombrar y eliminar.
        </p>
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {busy && <p role="status">Procesando acceso…</p>}
        <h3>Con acceso</h3>
        {!busy && !error && !page.items.length && (
          <p className="d-empty">Sin concesiones directas.</p>
        )}
        <ul className="shares" aria-label="Concesiones directas">
          {page.items.map((item) => (
            <li key={item.userId}>
              <span className="share-user">{item.username}</span>
              <span className="perm">
                Directo: {permissionLabel(item.permission)} · Efectivo:{' '}
                {permissionLabel(item.effectivePermission ?? item.permission)}
              </span>
              <button
                type="button"
                className="lnk"
                aria-label={`Modificar ${item.username}`}
                disabled={busy}
                onClick={() => {
                  setUsername(item.username);
                  setPermission(item.permission);
                  dialog.current?.querySelector('input')?.focus();
                }}
              >
                Modificar
              </button>
              <button
                type="button"
                className="lnk danger"
                aria-label={`Revocar ${item.username}`}
                disabled={busy}
                onClick={() => {
                  void revoke(item.userId, item.username);
                }}
              >
                Revocar
              </button>
            </li>
          ))}
        </ul>
        {page.nextCursor && (
          <button type="button" className="lnk" disabled={busy} onClick={() => void more()}>
            Más concesiones
          </button>
        )}
      </div>
      <div className="d-foot">
        <button type="button" className="btn" onClick={() => dialog.current?.close()}>
          Cerrar
        </button>
      </div>
    </dialog>
  );
}
