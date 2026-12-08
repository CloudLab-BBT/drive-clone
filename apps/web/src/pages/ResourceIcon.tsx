import type { Resource } from './useFilePage.ts';

const paths: Record<Resource['kind'], string> = {
  FOLDER:
    'M2 4.5A1.5 1.5 0 0 1 3.5 3h3.4l1.6 1.8h6A1.5 1.5 0 0 1 16 6.3v7.2A1.5 1.5 0 0 1 14.5 15h-11A1.5 1.5 0 0 1 2 13.5z',
  FILE: 'M4.5 2h6l3.5 3.5v9A1.5 1.5 0 0 1 12.5 16h-8A1.5 1.5 0 0 1 3 14.5v-11A1.5 1.5 0 0 1 4.5 2zm5.5 0v4h4',
};

export function ResourceIcon({ kind }: { kind: Resource['kind'] }) {
  return (
    <svg className="resource-icon" viewBox="0 0 18 18" width="16" height="16" aria-hidden="true">
      <path
        d={paths[kind]}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
