import { useRef, useState, type ReactNode } from 'react';

type Select = (selection: FileList | null) => void;

export function UploadButton({ onSelect }: { onSelect: Select }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="upload-start">
      <button
        type="button"
        className="btn btn-primary btn-upload"
        onClick={() => input.current?.click()}
        aria-describedby="upload-help"
      >
        Subir archivos
      </button>
      <p id="upload-help" className="side-help">
        Hasta 10 archivos por lote, 100 MiB cada uno.
      </p>
      <input
        ref={input}
        id="upload-files"
        className="upload-input"
        type="file"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          onSelect(event.target.files);
          event.target.value = '';
        }}
      />
    </div>
  );
}

export function DropZone({ onSelect, children }: { onSelect: Select; children: ReactNode }) {
  const [dragging, setDragging] = useState(false);
  return (
    <div
      className={`upload-dropzone${dragging ? ' is-dragging' : ''}`}
      aria-label="Zona para arrastrar y soltar archivos"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        onSelect(event.dataTransfer.files);
      }}
    >
      <p className="hint">
        <strong>Arrastra archivos sobre la lista para subirlos</strong>
        <span>o usa «Subir archivos». Máximo 10 por lote, 100 MiB cada uno.</span>
      </p>
      {children}
    </div>
  );
}
