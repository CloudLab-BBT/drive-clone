import { useState, type FormEvent } from 'react';
import { apiFetch } from '../api/client.ts';

export function FolderForm({ parentId, onCreated }: { parentId: string; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    setNotice('');
    try {
      await apiFetch('/api/v1/folders', {
        method: 'POST',
        body: JSON.stringify({ parentId, name: name.normalize('NFC').trim() }),
      });
      setName('');
      setNotice('Carpeta creada');
      onCreated();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="newfolder" aria-label="Nueva carpeta">
      <span className="newfolder-title" aria-hidden="true">
        Nueva carpeta
      </span>
      <label>
        <span className="sr-only">Nombre de la carpeta</span>
        <input
          required
          value={name}
          placeholder="Nombre de la carpeta"
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <button className="btn" type="submit" disabled={pending}>
        {pending ? 'Creando carpeta…' : 'Crear carpeta'}
      </button>
      {notice && (
        <p role="status" className="form-note">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="form-note is-error">
          {error}
        </p>
      )}
    </form>
  );
}
