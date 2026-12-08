import { Fragment, type ReactNode, type RefObject } from 'react';

export interface Location {
  id: string;
  name: string;
}

export function LocationHeader({
  trail,
  summary,
  heading,
  go,
  back,
  children,
}: {
  trail: Location[];
  summary: string;
  heading: RefObject<HTMLHeadingElement | null>;
  go: (index: number) => void;
  back?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="head">
      <div className="where">
        {trail.length > 1 ? (
          <nav className="crumbs" aria-label="Ubicación actual">
            {back && (
              <button type="button" className="back" onClick={back}>
                <span aria-hidden="true">← </span>Volver
              </button>
            )}
            {trail.map((location, index) =>
              index === trail.length - 1 ? (
                <span key={location.id} aria-current="location">
                  {location.name}
                </span>
              ) : (
                <Fragment key={location.id}>
                  <button type="button" className="crumb" onClick={() => go(index)}>
                    {location.name}
                  </button>
                  <span className="sep" aria-hidden="true">
                    /
                  </span>
                </Fragment>
              ),
            )}
          </nav>
        ) : (
          <p className="crumbs">{summary}</p>
        )}
        <h1 tabIndex={-1} ref={heading}>
          {trail.at(-1)?.name}
        </h1>
      </div>
      {children}
    </div>
  );
}
