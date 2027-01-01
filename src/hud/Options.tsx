import type { ReactNode } from "react";
import { SMALL_SCREEN, useMedia } from "../useMedia";

/** What is rarely changed. On small screens it is folded away, to leave room for the rest. */
export function Options({ children }: { children: ReactNode }) {
  const isSmall = useMedia(SMALL_SCREEN);
  if (!isSmall) return <div className="options">{children}</div>;
  return (
    <details className="options">
      <summary>Options</summary>
      {children}
    </details>
  );
}
