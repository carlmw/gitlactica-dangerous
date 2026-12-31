import { settings } from "../settings";
import { type Candidate, chooseLabels } from "./chooseLabels";
import "./labels.css";

export type LabelLayer = ReturnType<typeof createLabelLayer>;

type Label = { element: HTMLElement; width: number; hiddenFor: number };

/**
 * Names over the canvas, as plain elements moved without rendering React. They're
 * hidden from screen readers and take no clicks: the panels have the same names.
 */
export function createLabelLayer(parent: HTMLElement) {
  const { height, mostWidth, padding, fadeSeconds } = settings.labels;
  const layer = document.createElement("div");
  layer.className = "labels";
  layer.setAttribute("aria-hidden", "true");
  parent.append(layer);
  const measure = createMeasure();
  const labels = new Map<string, Label>();
  let shown: ReadonlySet<string> = new Set();

  function labelOf(id: string, kind: Candidate["kind"], text: string) {
    let label = labels.get(id);
    if (!label) {
      const element = document.createElement("span");
      element.className = kind;
      element.textContent = text;
      const width = Math.min(Math.ceil(measure(text)) + 2 * padding, mostWidth);
      Object.assign(element.style, {
        width: `${width}px`,
        height: `${height}px`,
        lineHeight: `${height}px`,
        padding: `0 ${padding}px`,
        transitionDuration: `${fadeSeconds}s`,
      });
      layer.append(element);
      label = { element, width, hiddenFor: Infinity };
      labels.set(id, label);
    }
    return label;
  }

  return {
    /** How wide something's label is. It's made the first time it's asked for. */
    widthOf: (id: string, kind: Candidate["kind"], text: string) => labelOf(id, kind, text).width,
    /** Call this once a frame, with the time since the last one. */
    show(candidates: Candidate[], screen: { width: number; height: number }, seconds: number) {
      shown = chooseLabels(candidates, shown, screen);
      for (const [id, label] of labels) {
        const isShown = shown.has(id);
        if (isShown !== (label.hiddenFor === 0)) label.element.classList.toggle("shown", isShown);
        label.hiddenFor = isShown ? 0 : label.hiddenFor + seconds;
      }
      for (const { id, x, y, width } of candidates) {
        const label = labels.get(id);
        // One that is fading out still has to keep up.
        if (!label || label.hiddenFor > fadeSeconds) continue;
        label.element.style.transform = `translate(${x - width / 2}px, ${y}px)`;
      }
    },
    remove: () => layer.remove(),
  };
}

/** Measures text without laying out the page. */
function createMeasure() {
  const context = document.createElement("canvas").getContext("2d");
  // The same font as in labels.css.
  if (context) context.font = "14px system-ui, sans-serif";
  return (text: string) => context?.measureText(text).width ?? text.length * 8;
}
