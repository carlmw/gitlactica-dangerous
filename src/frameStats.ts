/** Frame lengths are in milliseconds. */
export type FrameStats = { fps: number; median: number; p95: number; p99: number };

/** Sums up when frames were drawn, in milliseconds. null if there were too few. */
export function frameStats(timestamps: readonly number[]): FrameStats | null {
  const lengths = timestamps.slice(1).map((time, i) => time - (timestamps[i] as number));
  if (lengths.length === 0) return null;
  const total = lengths.reduce((sum, length) => sum + length, 0);
  lengths.sort((a, b) => a - b);
  const percentile = (percent: number) =>
    lengths[Math.max(Math.ceil((percent / 100) * lengths.length) - 1, 0)] as number;
  return {
    fps: (lengths.length * 1000) / total,
    median: percentile(50),
    p95: percentile(95),
    p99: percentile(99),
  };
}
