import type { CSSProperties } from 'react';

export function RollText({ children }: { children: string }) {
  return (
    <>
      <span className="sr-only">{children}</span>
      <span className="roll" aria-hidden="true">
        {Array.from(children).map((c, i) => (
          <span key={i} style={{ '--i': i } as CSSProperties}>{c}</span>
        ))}
      </span>
    </>
  );
}
