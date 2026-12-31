import { DAY, HOUR, MINUTE, SECOND } from "../settings";
import type { Change, CommitEvent, History } from "./types";

const start = Date.UTC(2026, 2, 2); // a Monday

/** `day` counts from 1, and `clock` is hh:mm or hh:mm:ss. */
function at(day: number, clock: string) {
  const [hours = 0, minutes = 0, seconds = 0] = clock.split(":").map(Number);
  return start + (day - 1) * DAY + hours * HOUR + minutes * MINUTE + seconds * SECOND;
}

const go = (added: number, removed: number): Change => ({ language: "Go", added, removed });
const ts = (added: number, removed: number): Change => ({ language: "TypeScript", added, removed });
const css = (added: number, removed: number): Change => ({ language: "CSS", added, removed });
const other = (added: number, removed: number): Change => ({ language: null, added, removed });

type Row = [
  day: number,
  clock: string,
  repoId: string,
  authorId: string,
  message: string,
  ...changes: Change[],
];

/** Written by hand to cover the edge cases that the spec lists. */
const rows: Row[] = [
  [1, "09:12", "api", "ada", "Add a tide lookup endpoint", go(84, 6)],
  [1, "09:40", "api", "ada", "Test the tide lookup", go(52, 0)],
  [1, "11:05", "api", "tom", "Correct the harbour depth units", go(9, 9)],
  [1, "15:30", "api", "priya", "Cache tide tables for a day", go(61, 14), other(3, 0)],
  [2, "03:00", "api", "bot", "Update dependencies", other(18, 18)],
  // Two people, one repo, the same moment.
  [2, "10:15", "api", "ada", "Return times in UTC", go(22, 17)],
  [2, "10:15", "api", "priya", "Log slow requests", go(31, 2)],
  [2, "14:48", "api", "tom", "Explain how to run it locally", other(40, 3)],
  // Only removes code.
  [3, "09:55", "api", "ada", "Remove the old forecast client", go(0, 640)],
  [3, "16:20", "api", "priya", "Tidy up after the removal", go(4, 27)],
  // No changes.
  [4, "09:05", "api", "tom", "Run the checks again"],
  [4, "13:10", "api", "ada", "Add berth bookings", go(210, 12)],
  // The web repo is created on day 5 at 10:00.
  [5, "10:00", "web", "priya", "Initial commit", ts(180, 0), css(45, 0), other(30, 0)],
  [5, "10:35", "web", "priya", "Show today's tides", ts(96, 8), css(20, 2)],
  // One person, two repos, seconds apart.
  [5, "14:22:05", "api", "ada", "Allow requests from the web app", go(12, 1)],
  [5, "14:22:31", "web", "ada", "Call the real API", ts(38, 21)],
  [6, "11:45", "web", "priya", "Try a darker palette", css(33, 30)],
  // Over 1,000 lines on its own.
  [8, "09:30", "web", "ada", "Generate the API client", ts(2350, 0), other(12, 0)],
  [8, "10:10", "web", "ada", "Use the generated client", ts(44, 71)],
  [8, "15:00", "api", "tom", "Validate berth numbers", go(35, 4)],
  [9, "03:00", "api", "bot", "Update dependencies", other(22, 20)],
  [9, "03:01", "web", "bot", "Update dependencies", other(160, 142)],
  // One person, two repos, the same moment.
  [9, "11:30", "api", "ada", "Rename quay to berth", go(48, 48)],
  [9, "11:30", "web", "ada", "Rename quay to berth", ts(29, 29)],
  // Takes Priya's ship away from web, so that the four below have to wait for it.
  [9, "14:10", "api", "priya", "Explain the berth rules", other(26, 2)],
  [9, "16:05", "web", "tom", "Fix a typo on the home page", ts(1, 1)],
  // Together these four pass 1,000 lines, but none does alone. They share a visit.
  [10, "13:00", "web", "priya", "Add the booking form", ts(310, 5), css(60, 0)],
  [10, "13:04", "web", "priya", "Add the booking calendar", ts(280, 12)],
  [10, "13:07", "web", "priya", "Add the booking summary", ts(190, 0), css(35, 4)],
  [10, "13:12", "web", "priya", "Test the booking pages", ts(260, 0)],
  [10, "17:20", "api", "ada", "Reject overlapping bookings", go(73, 11)],
  [11, "09:15", "api", "ada", "Test overlapping bookings", go(120, 0)],
  [11, "09:50", "web", "tom", "Make the calendar work by keyboard", ts(57, 23)],
  [11, "14:40", "web", "priya", "Split up the booking form", ts(145, 162)],
  [12, "10:25", "api", "priya", "Send booking emails", go(134, 8)],
  [12, "10:58", "api", "priya", "Retry failed emails", go(41, 6)],
  [12, "15:35", "web", "ada", "Show a message when the API is down", ts(39, 4), css(12, 0)],
  [13, "20:10", "web", "tom", "Remove unused styles", css(0, 58)],
  [14, "16:45", "api", "ada", "Prepare the first release", go(5, 2), other(28, 0)],
];

export function createSmall(): History {
  return {
    start,
    end: start + 14 * DAY,
    repos: [
      {
        id: "api",
        name: "harbour/api",
        createdAt: start - 200 * DAY,
        language: "Go",
        linesAtStart: 4200,
      },
      {
        id: "web",
        name: "harbour/web",
        createdAt: at(5, "10:00"),
        language: "TypeScript",
        linesAtStart: 0,
      },
      // Never gets a commit.
      {
        id: "notes",
        name: "harbour/notes",
        createdAt: start - 30 * DAY,
        language: null,
        linesAtStart: 120,
      },
    ],
    people: [
      { id: "ada", name: "Ada Moreno", login: "ada-moreno", kind: "human" },
      { id: "tom", name: "Tom Okafor", login: null, kind: "human" },
      { id: "priya", name: "Priya Nair", login: "priya-nair", kind: "human" },
      { id: "bot", name: "Tidy Bot", login: "tidy-bot[bot]", kind: "bot" },
    ],
    viewerId: "ada",
    events: rows.map(
      ([day, clock, repoId, authorId, message, ...changes], index): CommitEvent => ({
        type: "commit",
        id: `small-${String(index + 1).padStart(2, "0")}`,
        time: at(day, clock),
        repoId,
        authorId,
        message,
        changes,
      }),
    ),
  };
}
