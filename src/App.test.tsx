import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { App } from "./App";
import { datasets } from "./history/datasets";

// These render to text, so they need no browser. Behaviour is tested in e2e.

test("opens on the typical dataset, paused at the start, with labelled controls", () => {
  const html = renderToString(<App />);
  expect(html).toContain(">Play</button>");
  expect(html).toContain(">Overview</button>");
  expect(html).toMatch(/<option value="typical" selected="">Typical<\/option>/);
  expect(html).toContain('aria-valuetext="Wed 1 Jul 2026, 00:00 UTC"');
});

test("invalid data shows what is wrong in place of the scene", () => {
  const broken = datasets.small.create();
  broken.events[0]!.repoId = "nowhere";
  const typical = { label: "Typical", create: () => broken };
  const html = renderToString(<App datasets={{ ...datasets, typical }} />);
  expect(html).toContain("This data can’t be shown");
  expect(html).toContain("events[0].repoId is &quot;nowhere&quot;, but no repo has that id.");
  expect(html).not.toContain("<canvas");
  expect(html).not.toContain("Play");
  expect(html).toContain("<select");
});

test("a long list of problems is cut short", () => {
  const broken = datasets.typical.create();
  for (const event of broken.events) event.message = 0 as unknown as string;
  const typical = { label: "Typical", create: () => broken };
  const html = renderToString(<App datasets={{ ...datasets, typical }} />);
  expect(html.match(/<li>/g)).toHaveLength(11);
  expect(html.replaceAll("<!-- -->", "")).toContain("And 1490 more.");
});
