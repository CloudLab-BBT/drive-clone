import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { FileList } from './FileList.tsx';
import { UploadButton } from './UploadControls.tsx';
import { UploadTray } from './UploadTray.tsx';
import { useUploadBatch } from './useUploadBatch.ts';
import './Dashboard.css';

type Tab = 'mine' | 'shared' | 'account';
const tabs: { id: Tab; label: string }[] = [
  { id: 'mine', label: 'Mis archivos' },
  { id: 'shared', label: 'Compartidos conmigo' },
  { id: 'account', label: 'Cuenta' },
];

export function DashboardPage() {
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [tab, setTab] = useState<Tab>('mine');
  const [folderId, setFolderId] = useState<string>();
  const [reloads, setReloads] = useState({ mine: 0, shared: 0 });
  const { files, notice, addFiles, cancel } = useUploadBatch();
  const completed = files.filter((file) => file.status === 'COMPLETED').length;
  const previousCompleted = useRef(0);
  useEffect(() => {
    if (completed > previousCompleted.current)
      setReloads((current) => ({ ...current, mine: current.mine + 1 }));
    previousCompleted.current = completed;
  }, [completed]);

  function upload(selection: Parameters<typeof addFiles>[0] | null) {
    if (!selection || !user) return;
    void addFiles(selection, folderId ?? user.rootId);
    setTab('mine');
  }

  function open(next: Tab) {
    setTab(next);
    if (next !== 'account') setReloads((current) => ({ ...current, [next]: current[next] + 1 }));
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="app">
      <header className="top">
        <p className="brand">Mi Unidad</p>
        <p className="who">
          <span className="who-label">Sesión</span> {user?.username}
        </p>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="btn btn-quiet"
          disabled={isLoggingOut}
          aria-label="Cerrar sesión"
        >
          {isLoggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
      </header>

      <aside className="side">
        <UploadButton onSelect={upload} />
        <nav className="tabs" aria-label="Secciones">
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className="tab"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => open(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="main">
        <div hidden={tab !== 'mine'}>
          {user && (
            <FileList
              rootId={user.rootId}
              title="Mis archivos"
              manageFolders
              reload={reloads.mine}
              onLocation={setFolderId}
              onDropFiles={upload}
            />
          )}
        </div>
        <div hidden={tab !== 'shared'}>
          <FileList title="Compartidos conmigo" reload={reloads.shared} />
        </div>
        <section hidden={tab !== 'account'} aria-labelledby="account-title">
          <div className="head">
            <div className="where">
              <p className="crumbs">Datos de la sesión actual</p>
              <h1 id="account-title">Cuenta</h1>
            </div>
          </div>
          <dl className="account">
            <dt>Usuario</dt>
            <dd>{user?.username}</dd>
          </dl>
          <p className="root-notice">
            Tu carpeta raíz está protegida y aislada. No puede renombrarse, compartirse ni
            eliminarse.
          </p>
        </section>
      </main>

      <UploadTray files={files} notice={notice} cancel={cancel} />
    </div>
  );
}
