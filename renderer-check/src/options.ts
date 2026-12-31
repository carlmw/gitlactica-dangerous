export const MODES = {
  webgpu: "WebGPURenderer, WebGPU",
  "webgpu-webgl": "WebGPURenderer, forced WebGL 2",
  webgl: "WebGLRenderer (baseline)",
} as const;

// The counts match the stress and typical datasets in the stage 1 spec.
export const LOADS = {
  stress: { planets: 50, ships: 100, beams: 30, target: 30 },
  typical: { planets: 12, ships: 8, beams: 8, target: 60 },
} as const;

export type Mode = keyof typeof MODES;
export type Load = keyof typeof LOADS;

export const DPRS = [1, 1.5, 2] as const;

/** Times in the scene, in seconds, that suit comparing the modes by eye. */
export const STILLS = [
  { t: 0, label: "Overview" },
  { t: 7.5, label: "Planet close up" },
  { t: 15, label: "Ships and beams" },
  { t: 22.5, label: "Second planet" },
] as const;

export type Options = {
  mode: Mode;
  load: Load;
  dpr: number;
  /** A fixed time for a paused view, or null when moving. */
  still: number | null;
  /** True while working through every mode and load. */
  all: boolean;
};

export function readOptions(search: string): Options {
  const params = new URLSearchParams(search);
  const mode = params.get("mode") ?? "";
  const load = params.get("load") ?? "";
  const dpr = Number(params.get("dpr"));
  const still = params.get("still");
  return {
    mode: mode in MODES ? (mode as Mode) : "webgpu",
    load: load in LOADS ? (load as Load) : "stress",
    dpr: DPRS.some((d) => d === dpr) ? dpr : 2,
    still: still !== null && Number.isFinite(Number(still)) ? Number(still) : null,
    all: params.has("all"),
  };
}

export function toSearch(options: Options) {
  const params = new URLSearchParams({
    mode: options.mode,
    load: options.load,
    dpr: String(options.dpr),
  });
  if (options.still !== null) params.set("still", String(options.still));
  if (options.all) params.set("all", "");
  return `?${params}`;
}

/** The next run when working through everything, or null at the end. */
export function nextRun(options: Options): Options | null {
  const runs = Object.keys(LOADS).flatMap((load) =>
    Object.keys(MODES).map((mode) => ({ mode: mode as Mode, load: load as Load })),
  );
  const index = runs.findIndex(
    (run) => run.mode === options.mode && run.load === options.load,
  );
  const next = runs[index + 1];
  return next ? { ...options, ...next } : null;
}
