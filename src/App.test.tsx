import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { App } from "./App";
import { datasets } from "./history/datasets";

// These render to text, so they need no browser. Behaviour is tested in e2e.

/** What each button says, including the parts left out on small screens. */
const buttonsIn = (html: string) =>
  [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map(([, inside]) => inside?.replace(/<[^>]*>/g, ""));

test("opens on the typical dataset, paused at the start, with labelled controls", () => {
  const html = renderToString(<App />);
  expect(html).toContain(">Play</button>");
  expect(html).toContain(">Overview</button>");
  expect(html).toMatch(/<option value="typical" selected="">Typical<\/option>/);
  expect(html).toContain('aria-valuetext="Wed 1 Jul 2026, 00:00 UTC"');
  expect(buttonsIn(html)).toEqual(
    expect.arrayContaining(["Previous commit", "Play backwards", "Play", "Next commit", "Keyboard"]),
  );
  expect(html).toMatch(/<option value="21600000" selected="">6 hours per second<\/option>/);
  expect(html).toMatch(/<input type="checkbox" checked=""\/>Skip quiet<span class="long"> periods/);
  expect(html).toMatch(/<svg role="img" aria-label="Chart of [\d,]+ commits over 90 days\./);
});

test("opens at the moment and view in the address", () => {
  const search = "?dataset=small&date=2026-03-06T14:22:05.007Z&speed=1d&skip=off&planet=web";
  const html = renderToString(<App search={search} />);
  expect(html).toMatch(/<option value="small" selected="">/);
  expect(html).toContain('dateTime="2026-03-06T14:22:05.007Z"');
  expect(html).toMatch(/<option value="86400000" selected="">1 day per second<\/option>/);
  expect(html).toMatch(/<input type="checkbox"\/>Skip quiet<span class="long"> periods/);
  expect(html).toContain("Looking at harbour/web");
});

test("opens following the viewer, and says that their ship isn't there yet", () => {
  const html = renderToString(<App search="?dataset=small" />);
  expect(html.replaceAll("<!-- -->", "")).toContain("<label>Following <select>");
  expect(html).toContain('<option value="ada" selected="">Ada Moreno (you)</option>');
  expect(buttonsIn(html)).toContain("Return to ship");
  expect(html).toContain("Outside the galaxy");
});

test("opens following the person in the address, by name if they have no login", () => {
  const html = renderToString(<App search="?dataset=small&date=2026-03-05&ship=tom" />);
  expect(html).toContain('<option value="tom" selected="">Tom Okafor</option>');
  expect(html).toContain("<h2>Tom Okafor</h2>");
  expect(html).not.toContain("<h2>harbour/api</h2>");
  expect(html).not.toContain("Outside the galaxy");
});

test("opens following nobody", () => {
  for (const search of ["?dataset=small&follow=off", "?dataset=small&planet=api"]) {
    const html = renderToString(<App search={search} />);
    expect(html).toContain('<option value="" selected="">Nobody</option>');
    expect(buttonsIn(html)).not.toContain("Return to ship");
    expect(html.includes("<h2>harbour/api</h2>")).toBe(search.includes("planet"));
    expect(html).not.toContain("Outside the galaxy");
  }
});

test("an address with an unknown planet and a date outside the history still opens", () => {
  const html = renderToString(<App search="?dataset=small&date=2031-01-01&planet=gone" />);
  expect(html).toContain('dateTime="2026-03-16T00:00:00.000Z"');
  expect(html).not.toContain("Looking at");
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

test("quality is automatic to begin with, and says which level that means", () => {
  const html = renderToString(<App />);
  expect(html).toMatch(/<select aria-label="Quality"/);
  expect(html).toContain('<option value="automatic" selected="">Automatic quality (high)</option>');
  expect(html).toContain('<option value="low">Low quality</option>');
});

test("the frame rate can be measured, but only when the address asks for it", () => {
  expect(renderToString(<App />)).not.toContain("Measure frame rate");
  expect(renderToString(<App search="?dataset=stress&measure" />)).toContain("Measure frame rate");
});

test("the planet being looked at can be chosen from a list", () => {
  const html = renderToString(<App search="?dataset=small&planet=web" />);
  expect(html.replaceAll("<!-- -->", "")).toContain('<label class="planet-picker">Planet <select>');
  expect(html).toContain('<option value="web" selected="">harbour/web</option>');
});
