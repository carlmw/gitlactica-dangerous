const found = new Set<string>();

// R3F 9 still uses this class, so it says nothing about the renderer.
const EXPECTED = "THREE.Clock";

function record(parts: unknown[]) {
  const text = parts.map(String).join(" ").trim();
  if (text && !text.includes(EXPECTED)) found.add(text.slice(0, 300));
}

/**
 * Collects console errors and warnings. A shader that fails to compile, or a
 * fall back to WebGL 2, shows up only there.
 */
export function watchForProblems() {
  for (const level of ["error", "warn"] as const) {
    const original = console[level];
    console[level] = (...parts: unknown[]) => {
      record(parts);
      original(...parts);
    };
  }
  window.addEventListener("error", (event) => record([event.message]));
  window.addEventListener("unhandledrejection", (event) => record([event.reason]));
}

export const problemsSoFar = () => [...found];
