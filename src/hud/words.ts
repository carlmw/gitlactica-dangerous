import type { Change } from "../history/types";
import { settings } from "../settings";

const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

/** "1 commit", "2,350 commits", "0.5 days" */
export function countOf(amount: number, thing: string) {
  const text = number.format(amount);
  return `${text} ${thing}${text === "1" ? "" : "s"}`;
}

/** The first line of a commit message that has anything in it, on one line. */
export function summaryOf(message: string) {
  const line = message
    // These reorder the text after them, which could disguise it.
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, "")
    .split(/[\r\n]+/)
    .map((text) => text.replace(/[\s\p{Cc}]+/gu, " ").trim())
    .find((text) => text !== "");
  if (!line) return "No message";
  const characters = [...line];
  const most = settings.reading.messageLength;
  return characters.length > most ? `${characters.slice(0, most - 1).join("")}…` : line;
}

export function linesChanged(changes: Change[]) {
  let added = 0;
  let removed = 0;
  for (const change of changes) {
    added += change.added;
    removed += change.removed;
  }
  if (added && removed) return `${countOf(added, "line")} added, ${number.format(removed)} removed`;
  if (added) return `${countOf(added, "line")} added`;
  if (removed) return `${countOf(removed, "line")} removed`;
  return "No lines changed";
}

/** The languages with the most lines changed, and how many others there are. */
export function languagesOf(changes: Change[]) {
  const totals = new Map<string | null, number>();
  for (const { language, added, removed } of changes) {
    if (added + removed === 0) continue;
    totals.set(language, (totals.get(language) ?? 0) + added + removed);
  }
  const ordered = [...totals].sort(([, a], [, b]) => b - a).map(([language]) => language);
  const languages = ordered.slice(0, settings.reading.languages);
  return { languages, more: ordered.length - languages.length };
}

export function languageLabel(language: string | null) {
  return language ?? "Other";
}
