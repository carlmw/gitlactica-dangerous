import { settings } from "../settings";

/** A planet's radius for a repo with this many lines, on a log scale. */
export function drawnRadius(lines: number) {
  const { minRadius, maxRadius, minLines, maxLines } = settings.planet;
  const share = Math.log(Math.max(lines, minLines) / minLines) / Math.log(maxLines / minLines);
  return minRadius + Math.min(share, 1) * (maxRadius - minRadius);
}
