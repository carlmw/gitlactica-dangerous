import type { Backend } from "./kit";
import { frameStats, percentile, type Run, type Stats } from "./measure";
import { type Load, LOADS, type Mode, MODES } from "./options";

export type Result = {
  mode: Mode;
  load: Load;
  backend: Backend | null;
  stats: Stats | null;
  cpuMedian: number;
  cpuP95: number;
  width: number;
  height: number;
  dpr: number;
  emptyPageFps: number;
  userAgent: string;
  finished: string;
  /** Why the figures can't be used, if they can't. */
  invalid: string | null;
  problems: string[];
};

const KEY = "renderer-check-results";

export function loadResults(): Result[] {
  return JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as Result[];
}

/** Adds a result, replacing an earlier one for the same settings. */
export function saveResult(result: Result) {
  const others = loadResults().filter(
    (old) =>
      old.mode !== result.mode || old.load !== result.load || old.dpr !== result.dpr,
  );
  sessionStorage.setItem(KEY, JSON.stringify([...others, result]));
}

export function clearResults() {
  sessionStorage.removeItem(KEY);
}

export function summarise(run: Run) {
  const cpu = [...run.cpu].sort((a, b) => a - b);
  return {
    stats: frameStats(run.timestamps),
    cpuMedian: percentile(cpu, 50),
    cpuP95: percentile(cpu, 95),
  };
}

/** Allows 2%, because a 60 Hz display often averages slightly under 60. */
export function meetsTarget(result: Result) {
  if (!result.stats || result.invalid) return "No valid result";
  return result.stats.fps >= LOADS[result.load].target * 0.98 ? "Yes" : "No";
}

/** Whether the renderer used something other than what was asked for. */
export function fellBack(mode: Mode, backend: Backend) {
  return mode === "webgpu" && backend.name !== "WebGPU";
}

const number = (value: number) => (Number.isFinite(value) ? value.toFixed(1) : "–");
const cell = (text: string) => text.replaceAll("|", "\\|").replaceAll("\n", " ");

function row(result: Result) {
  const { stats, backend } = result;
  return [
    MODES[result.mode],
    backend ? backend.name + (fellBack(result.mode, backend) ? " (fell back)" : "") : "None",
    `${result.load} (${LOADS[result.load].target})`,
    `${result.width} × ${result.height}`,
    String(result.dpr),
    number(stats?.fps ?? NaN),
    number(stats?.median ?? NaN),
    number(stats?.p95 ?? NaN),
    number(stats?.p99 ?? NaN),
    `${number(result.cpuMedian)} / ${number(result.cpuP95)}`,
    meetsTarget(result),
  ].map(cell);
}

const HEADINGS = [
  "Asked for",
  "Active backend",
  "Load (target fps)",
  "Resolution",
  "Pixel ratio",
  "Average fps",
  "Median ms",
  "95th ms",
  "99th ms",
  "JavaScript ms, median / 95th",
  "Meets target",
];

export function toMarkdown(results: readonly Result[]) {
  const last = results.at(-1);
  if (!last) return "";
  const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
  const gpus = new Set(
    results.flatMap(({ backend }) => (backend ? [`${backend.name}: ${backend.gpu}`] : [])),
  );
  const notes = results.flatMap((result) =>
    [result.invalid, ...result.problems]
      .filter((note) => note !== null)
      .map((note) => `- ${MODES[result.mode]}, ${result.load}: ${cell(note)}`),
  );
  return [
    `Browser: \`${last.userAgent}\``,
    "",
    "GPU, as the browser gives it:",
    "",
    ...[...gpus].map((gpu) => `- ${gpu}`),
    "",
    `Finished: ${last.finished}`,
    "",
    `Frame rates can't go above the display's rate. An empty page ran at ${results
      .map((result) => Math.round(result.emptyPageFps))
      .filter((fps, i, all) => all.indexOf(fps) === i)
      .join(" or ")} fps.`,
    "",
    line(HEADINGS),
    line(HEADINGS.map(() => "---")),
    ...results.map((result) => line(row(result))),
    "",
    ...(notes.length > 0 ? ["Problems:", "", ...notes] : ["No errors or warnings."]),
    "",
  ].join("\n");
}
