import type { History } from "../history/types";
import { DAY, HOUR } from "../settings";
import { formatDate } from "./dates";

/** How many commits landed in each of this many equal periods of the history. */
export function commitCounts({ start, end, events }: History, periods: number) {
  const counts = new Array<number>(periods).fill(0);
  for (const { time } of events) {
    const period = Math.min(Math.floor(((time - start) / (end - start)) * periods), periods - 1);
    counts[period] = (counts[period] ?? 0) + 1;
  }
  return counts;
}

/** The first of the busiest periods, or null if there are no commits. */
export function busiestPeriod({ start, end }: History, counts: number[]) {
  const commits = Math.max(0, ...counts);
  if (commits === 0) return null;
  return { start: start + (counts.indexOf(commits) / counts.length) * (end - start), commits };
}

/** Says in words what a chart of these counts shows. */
export function describeActivity(history: History, counts: number[]) {
  const busiest = busiestPeriod(history, counts);
  if (!busiest) return "There are no commits.";
  const length = history.end - history.start;
  return (
    `Chart of ${count(history.events.length, "commit")} over ${count(length / DAY, "day")}. ` +
    `The busiest ${count(length / counts.length / HOUR, "hour")} started on ` +
    `${formatDate(busiest.start)}, with ${count(busiest.commits, "commit")}.`
  );
}

const oneDecimal = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

function count(amount: number, thing: string) {
  const text = oneDecimal.format(amount);
  return `${text} ${thing}${text === "1" ? "" : "s"}`;
}
