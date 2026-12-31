import { type ReactNode, useState } from "react";
import { settings } from "../settings";

type Props = { title: string; children: ReactNode };

/** Starts closed on small screens, so that it doesn't cover the galaxy. */
export function Panel({ title, children }: Props) {
  const [isOpen, setOpen] = useState(
    () => typeof window === "undefined" || window.innerWidth >= settings.reading.openFrom,
  );
  return (
    <details
      className="panel"
      open={isOpen}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <h2>{title}</h2>
      </summary>
      {/* Left out while closed, to save working it out. */}
      {isOpen && children}
    </details>
  );
}
