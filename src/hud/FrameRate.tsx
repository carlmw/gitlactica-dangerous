import { useEffect, useState } from "react";
import { frameStats } from "../frameStats";
import { settings } from "../settings";

/** Measures the frame rate, for checking against the targets in the spec. */
export function FrameRate() {
  const [isMeasuring, setIsMeasuring] = useState(false);
  const [result, setResult] = useState("");
  const { measureSeconds } = settings.quality;

  useEffect(() => {
    if (!isMeasuring) return;
    const timestamps: number[] = [];
    let request = requestAnimationFrame(function next(time) {
      timestamps.push(time);
      if (time - (timestamps[0] ?? time) < measureSeconds * 1000) {
        request = requestAnimationFrame(next);
        return;
      }
      setResult(describe(timestamps));
      setIsMeasuring(false);
    });
    return () => cancelAnimationFrame(request);
  }, [isMeasuring, measureSeconds]);

  return (
    <div className="frame-rate">
      <button type="button" disabled={isMeasuring} onClick={() => setIsMeasuring(true)}>
        {isMeasuring ? "Measuring…" : "Measure frame rate"}
      </button>
      <output>{result}</output>
    </div>
  );
}

function describe(timestamps: number[]) {
  const stats = frameStats(timestamps);
  const canvas = document.querySelector("canvas");
  if (!stats || !canvas) return "Nothing was drawn.";
  const [average, median, p95, p99] = [stats.fps, stats.median, stats.p95, stats.p99].map((value) => value.toFixed(1));
  return (
    `${average} frames a second on average. Frames took ${median} ms at the median, ` +
    `${p95} ms at the 95th percentile and ${p99} ms at the 99th. ` +
    `Drawn with ${canvas.dataset.backend} at ${canvas.width} × ${canvas.height}.`
  );
}
