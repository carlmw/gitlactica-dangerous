export const WARM_UP_SECONDS = 10;
export const MEASURE_SECONDS = 30;

export type Stats = {
  frames: number;
  fps: number;
  median: number;
  p95: number;
  p99: number;
};

/** The nearest-rank percentile of a sorted list. */
export function percentile(sorted: readonly number[], p: number) {
  if (sorted.length === 0) return NaN;
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[rank - 1] ?? NaN;
}

/** Summarises frame timestamps, in milliseconds. */
export function frameStats(timestamps: readonly number[]): Stats {
  const times = timestamps.slice(1).map((time, i) => time - (timestamps[i] ?? time));
  const total = times.reduce((sum, time) => sum + time, 0);
  const sorted = times.sort((a, b) => a - b);
  return {
    frames: sorted.length,
    fps: total > 0 ? (sorted.length * 1000) / total : NaN,
    median: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
  };
}

/** The frame rate of an empty page, which is the most any run can reach. */
export function measureEmptyPage(frames = 90): Promise<number> {
  return new Promise((resolve) => {
    const timestamps: number[] = [];
    const tick = (timestamp: number) => {
      timestamps.push(timestamp);
      // The first frames are uneven while the page loads.
      if (timestamps.length < frames) requestAnimationFrame(tick);
      else resolve(1000 / frameStats(timestamps.slice(30)).median);
    };
    requestAnimationFrame(tick);
  });
}

export type Run = {
  phase: "idle" | "warm-up" | "measuring" | "done";
  /** The timestamp at which the current phase began, or -1 before its first frame. */
  start: number;
  timestamps: number[];
  /** Time spent in JavaScript on each frame. */
  cpu: number[];
  /** Called with the canvas after the next frame is drawn. */
  capture: ((canvas: HTMLCanvasElement) => void) | null;
};

export function newRun(): Run {
  return { phase: "idle", start: -1, timestamps: [], cpu: [], capture: null };
}

/**
 * Moves a run on by one frame and returns the time to draw. The warm-up covers
 * the whole path quickly, so every shader is compiled before measuring.
 */
export function advanceRun(run: Run, timestamp: number): number {
  if (run.start < 0) run.start = timestamp;
  let elapsed = (timestamp - run.start) / 1000;
  if (run.phase === "warm-up" && elapsed >= WARM_UP_SECONDS) {
    run.phase = "measuring";
    run.start = timestamp;
    elapsed = 0;
  }
  if (run.phase === "measuring") {
    run.timestamps.push(timestamp);
    if (elapsed >= MEASURE_SECONDS) run.phase = "done";
  }
  return run.phase === "warm-up"
    ? (elapsed * MEASURE_SECONDS) / WARM_UP_SECONDS
    : elapsed;
}

/** Records a drawn frame. */
export function finishFrame(run: Run, elapsed: number, canvas: HTMLCanvasElement) {
  if (run.phase === "measuring") run.cpu.push(elapsed);
  // The canvas can only be read in the same task as the drawing.
  run.capture?.(canvas);
  run.capture = null;
}

export function captureNextFrame(run: Run, capture: Run["capture"]) {
  run.capture = capture;
}
