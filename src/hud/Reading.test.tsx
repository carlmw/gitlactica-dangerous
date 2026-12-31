import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { createSmall } from "../history/small";
import type { CommitEvent, History } from "../history/types";
import { createPlayer } from "../player";
import { DAY, HOUR, MINUTE } from "../settings";
import { Reading } from "./Reading";

// These render to text, so they need no browser. Behaviour is tested in e2e.

type Options = {
  history?: History;
  at?: number;
  repoId?: string | null;
  personId?: string | null;
};

function read({ history = createSmall(), at = history.start, repoId = null, personId = null }: Options) {
  const player = createPlayer(history, { speed: 6 * HOUR, skipsQuiet: true }, at);
  const html = renderToString(<Reading player={player} repoId={repoId} personId={personId} />);
  return html.replaceAll("<!-- -->", "");
}

/** The words alone, with a bar between pieces. */
const wordsOf = (html: string) => html.replace(/(<[^>]*>)+/g, "|");

const { start, events } = createSmall();

test("before the first commit the list says there are none", () => {
  expect(wordsOf(read({}))).toContain("No commits yet");
});

test("the list says who did what, where, when and how much, and what is waiting", () => {
  const words = wordsOf(read({ at: events[0]!.time }));
  expect(words).toContain("1 commit so far, 1 waiting for a ship");
  expect(words).toContain(
    "|Add a tide lookup endpoint|Ada Moreno| in |harbour/api|Mon 2 Mar 2026, 09:12 UTC|" +
      "84 lines added, 6 removed, in |Go|Waiting for a ship|",
  );
});

test("commits are marked as waiting only until they are acted out", () => {
  const history = createSmall();
  const player = createPlayer(history, { speed: 6 * HOUR, skipsQuiet: true }, history.end);
  player.play();
  for (let i = 0; i < 1000; i++) player.advance(0.1);
  const words = wordsOf(renderToString(<Reading player={player} repoId={null} personId={null} />));
  expect(words).toContain("Prepare the first release");
  expect(words).not.toContain("aiting for a ship");
});

test("a planet shows its name, language, lines and own commits", () => {
  const words = wordsOf(read({ at: events[0]!.time, repoId: "api" }));
  expect(words).toContain("|harbour/api|");
  expect(words).toContain("|Go|");
  expect(words).toContain("4,278 lines of code");
  expect(words).toContain("1 commit so far");
});

test("a planet with no language or commits says so", () => {
  const words = wordsOf(read({ at: start + 9 * DAY, repoId: "notes" }));
  expect(words).toContain("No main language");
  expect(words).toContain("120 lines of code");
  expect(words).toContain("No commits yet");
});

test("a planet that isn't created yet says when it will be", () => {
  const words = wordsOf(read({ repoId: "web" }));
  expect(words).toContain("harbour/web");
  expect(words).toContain("Not created until Fri 6 Mar 2026, 10:00 UTC");
  expect(words).not.toContain("lines of code");
});

test("a ship shows its person, where it is and their own commits", () => {
  const words = wordsOf(read({ at: events[0]!.time + MINUTE, personId: "ada" }));
  expect(words).toContain("|Ada Moreno|");
  expect(words).toContain("GitHub account: ada-moreno");
  expect(words).toContain("Travelling to harbour/api from outside the galaxy");
});

test("someone without a GitHub account is shown by name", () => {
  const words = wordsOf(read({ personId: "tom" }));
  expect(words).toContain("|Tom Okafor|");
  expect(words).toContain("No GitHub account");
  expect(words).toContain("Outside the galaxy");
});

test("a bot is said to be one", () => {
  expect(wordsOf(read({ personId: "bot" }))).toContain("A bot");
});

test("a planet or person that isn't in the data shows nothing", () => {
  expect(read({ repoId: "gone", personId: "gone" })).toBe(read({}));
});

test("everything from the data is shown as plain text", () => {
  const history = createSmall();
  const first = history.events[0]!;
  const commit: CommitEvent = { ...first, message: '<img src=x onerror="alert(1)">\n\nMore' };
  history.events[0] = commit;
  history.repos[0]!.name = "<b>/<i>";
  const html = read({ history, at: first.time, repoId: "api" });
  expect(html).toContain("&lt;img src=x");
  expect(html).not.toContain("<img");
  expect(html).not.toContain("<i>");
});

test("a commit with no changes, and one in an unknown language, can be read", () => {
  const history = createSmall();
  const [first] = history.events;
  history.events = [
    { ...first!, id: "a", message: "", changes: [] },
    { ...first!, id: "b", changes: [{ language: null, added: 3, removed: 0 }] },
  ];
  const words = wordsOf(read({ history, at: first!.time }));
  expect(words).toContain("|No message|");
  expect(words).toContain("|No lines changed|");
  expect(words).toContain("|3 lines added, in |Other|");
});

test("nothing in the text is announced as it changes", () => {
  const html = read({ at: start + 9 * DAY, repoId: "api", personId: "ada" });
  expect(html).not.toMatch(/aria-live|role="(status|log|alert)"|<output/);
});
