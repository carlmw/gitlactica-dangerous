import { Component, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { Backend } from "./kit";
import {
  captureNextFrame,
  MEASURE_SECONDS,
  measureEmptyPage,
  newRun,
  WARM_UP_SECONDS,
} from "./measure";
import {
  DPRS,
  type Load,
  LOADS,
  type Mode,
  MODES,
  nextRun,
  type Options,
  readOptions,
  STILLS,
  toSearch,
} from "./options";
import { problemsSoFar } from "./problems";
import {
  clearResults,
  fellBack,
  loadResults,
  meetsTarget,
  saveResult,
  summarise,
  toMarkdown,
} from "./report";
import { Stage } from "./Stage";

// The same in every window, so that results can be compared.
const WIDTH = 1440;
const HEIGHT = 810;
const TIME_LIMIT_SECONDS = 120;

const options = readOptions(location.search);

class ErrorBoundary extends Component<
  { onError: (error: unknown) => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    this.props.onError(error);
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Choice({ to, children }: { to: Partial<Options>; children: ReactNode }) {
  const target = { ...options, all: false, ...to };
  const current = toSearch(target) === toSearch(options);
  // A new page for each choice gives every run a fresh renderer.
  return (
    <a href={toSearch(target)} aria-current={current ? "true" : undefined}>
      {children}
    </a>
  );
}

function useScale() {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const update = () =>
      setScale(Math.min(1, (innerWidth - 400) / WIDTH, (innerHeight - 32) / HEIGHT));
    update();
    addEventListener("resize", update);
    return () => removeEventListener("resize", update);
  }, []);
  return Math.max(scale, 0.2);
}

type Phase = "starting" | "ready" | "running" | "done" | "failed";

export function App() {
  const scale = useScale();
  const [run] = useState(newRun);
  const [backend, setBackend] = useState<Backend | null>(null);
  const [emptyPageFps, setEmptyPageFps] = useState(0);
  const [phase, setPhase] = useState<Phase>("starting");
  const [failure, setFailure] = useState("");
  const [results, setResults] = useState(loadResults);
  const [copied, setCopied] = useState("");
  const hidden = useRef(false);

  useEffect(() => {
    void measureEmptyPage().then(setEmptyPageFps);
    const onVisibility = () => {
      if (document.hidden) hidden.current = true;
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const finish = useCallback(
    (error: string | null) => {
      saveResult({
        mode: options.mode,
        load: options.load,
        backend,
        ...(error === null
          ? summarise(run)
          : { stats: null, cpuMedian: NaN, cpuP95: NaN }),
        width: WIDTH * options.dpr,
        height: HEIGHT * options.dpr,
        dpr: options.dpr,
        emptyPageFps,
        userAgent: navigator.userAgent,
        finished: new Date().toISOString(),
        invalid:
          error ??
          (hidden.current ? "Not valid, because the page was hidden during the run" : null),
        problems: problemsSoFar(),
      });
      setResults(loadResults());
      setFailure(error ?? "");
      setPhase(error === null ? "done" : "failed");
      const next = options.all ? nextRun(options) : null;
      if (next) location.assign(toSearch(next));
      else if (options.all) history.replaceState(null, "", toSearch({ ...options, all: false }));
    },
    [backend, emptyPageFps, run],
  );

  const start = useCallback(() => {
    hidden.current = document.hidden;
    Object.assign(run, newRun(), { phase: "warm-up" });
    setPhase("running");
  }, [run]);

  const onReady = useCallback(
    (active: Backend) => {
      setBackend(active);
      if (options.all) start();
      else setPhase("ready");
    },
    [start],
  );

  useEffect(() => {
    const waiting = phase === "running" || (options.all && phase === "starting");
    if (!waiting) return;
    const timer = setTimeout(
      () => finish(`Did not finish within ${TIME_LIMIT_SECONDS} seconds`),
      TIME_LIMIT_SECONDS * 1000,
    );
    return () => clearTimeout(timer);
  }, [phase, finish]);

  const copy = () => {
    navigator.clipboard.writeText(toMarkdown(results)).then(
      () => setCopied("Copied"),
      () => setCopied("Couldn't copy. Select the text below instead."),
    );
  };

  const saveImage = () => {
    captureNextFrame(run, (canvas) =>
      canvas.toBlob((blob) => {
        if (!blob) return;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `${options.mode}-${options.load}-${options.still ?? "moving"}.png`;
        link.click();
        URL.revokeObjectURL(link.href);
      }),
    );
  };

  const status = {
    starting: "Starting…",
    ready: "Ready.",
    running: `Running: ${WARM_UP_SECONDS} seconds to warm up, then ${MEASURE_SECONDS} measured. Leave this tab in front.`,
    done: "Finished. The result is below.",
    failed: `Failed: ${failure}`,
  }[phase];

  return (
    <main>
      <section className="panel">
        <h1>Renderer check</h1>

        <p
          className={backend && fellBack(options.mode, backend) ? "backend wrong" : "backend"}
          role="status"
        >
          {backend ? (
            <>
              <strong>Active: {backend.name}</strong>
              {fellBack(options.mode, backend) &&
                "This browser did not provide WebGPU, so this is the fallback."}
              <span>{backend.detail}</span>
              <span>{backend.gpu}</span>
            </>
          ) : (
            <strong>No renderer yet</strong>
          )}
        </p>

        <h2>Measure</h2>
        <p className="buttons">
          <a className="main" href={toSearch({ mode: "webgpu", load: "stress", dpr: options.dpr, still: null, all: true })}>
            Run everything (about 5 minutes)
          </a>
          <button
            onClick={start}
            disabled={options.still !== null || phase === "starting" || phase === "running"}
          >
            Run this one
          </button>
        </p>
        <p role="status">{status}</p>

        <h2>Mode</h2>
        <nav>
          {Object.entries(MODES).map(([mode, label]) => (
            <Choice key={mode} to={{ mode: mode as Mode }}>
              {label}
            </Choice>
          ))}
        </nav>

        <h2>Load</h2>
        <nav>
          {Object.entries(LOADS).map(([load, { planets, ships, beams }]) => (
            <Choice key={load} to={{ load: load as Load }}>
              {load}: {planets} planets, {ships} ships, {beams} beams
            </Choice>
          ))}
        </nav>

        <h2>Pixel ratio</h2>
        <nav className="row">
          {DPRS.map((dpr) => (
            <Choice key={dpr} to={{ dpr }}>
              {dpr}
            </Choice>
          ))}
        </nav>

        <h2>View</h2>
        <nav>
          <Choice to={{ still: null }}>Moving</Choice>
          {STILLS.map(({ t, label }) => (
            <Choice key={t} to={{ still: t }}>
              Paused: {label}
            </Choice>
          ))}
        </nav>
        <p className="buttons">
          <button onClick={saveImage} disabled={!backend}>
            Save image
          </button>
        </p>

        <h2>Results</h2>
        {results.length === 0 ? (
          <p>None yet in this tab.</p>
        ) : (
          <>
            <ul>
              {results.map((result) => (
                <li key={`${result.mode} ${result.load} ${result.dpr}`}>
                  {MODES[result.mode]}, {result.load}, ratio {result.dpr}:{" "}
                  {result.stats?.fps.toFixed(1) ?? "no"} fps. Meets target: {meetsTarget(result)}.
                </li>
              ))}
            </ul>
            <p className="buttons">
              <button className="main" onClick={copy}>
                Copy results
              </button>
              <button
                onClick={() => {
                  clearResults();
                  setResults([]);
                }}
              >
                Clear results
              </button>
              <span role="status">{copied}</span>
            </p>
            <textarea readOnly aria-label="Results as Markdown" value={toMarkdown(results)} />
          </>
        )}
      </section>

      <div className="stage" style={{ width: WIDTH * scale, height: HEIGHT * scale }}>
        <div style={{ width: WIDTH, height: HEIGHT, transform: `scale(${scale})` }}>
          {emptyPageFps > 0 && (
            <ErrorBoundary onError={(error) => finish(String(error))}>
              <Stage
                mode={options.mode}
                load={options.load}
                dpr={options.dpr}
                still={options.still}
                run={run}
                onReady={onReady}
                onDone={() => finish(null)}
              />
            </ErrorBoundary>
          )}
        </div>
      </div>
    </main>
  );
}
