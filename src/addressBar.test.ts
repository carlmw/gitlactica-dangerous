import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { type Address, parseAddress } from "./address";
import { createAddressBar } from "./addressBar";
import { HOUR } from "./settings";

const start = Date.UTC(2026, 6, 1);
let entries: string[];
let writes: number;
let now: Address;

const browser = {
  replace(search: string) {
    entries[entries.length - 1] = search;
    writes++;
  },
  push(search: string) {
    entries.push(search);
  },
};
const shown = () => parseAddress(entries.at(-1)!);

beforeEach(() => {
  vi.useFakeTimers();
  entries = [""];
  writes = 0;
  now = { datasetId: "typical", date: start, speed: 6 * HOUR, skipsQuiet: true, planetId: null };
});
afterEach(() => {
  vi.useRealTimers();
});

test("shows the address as soon as it follows something", () => {
  createAddressBar(browser).follow(() => now);
  expect(shown()).toEqual(now);
});

test("during playback it writes twice a second and is never further behind", () => {
  const bar = createAddressBar(browser);
  bar.follow(() => now);
  for (let frame = 1; frame <= 600; frame++) {
    vi.advanceTimersByTime(1000 / 60);
    now = { ...now, date: start + frame };
    bar.changed();
    expect(frame - (shown().date! - start)).toBeLessThanOrEqual(31);
  }
  expect(writes).toBeGreaterThan(15);
  expect(writes).toBeLessThanOrEqual(21);
});

test("the last change is always written", () => {
  const bar = createAddressBar(browser);
  bar.follow(() => now);
  now = { ...now, date: start + 5 };
  bar.changed();
  vi.advanceTimersByTime(500);
  expect(shown().date).toBe(start + 5);
});

test("flushing writes the exact moment at once", () => {
  const bar = createAddressBar(browser);
  bar.follow(() => now);
  now = { ...now, date: start + 5 };
  bar.changed();
  bar.flush();
  expect(shown().date).toBe(start + 5);
});

test("nothing is written when nothing has changed", () => {
  const bar = createAddressBar(browser);
  bar.follow(() => now);
  bar.changed();
  bar.flush();
  vi.advanceTimersByTime(5000);
  expect(writes).toBe(1);
});

test("a new entry leaves the old one at the exact moment it was left", () => {
  const bar = createAddressBar(browser);
  bar.follow(() => now);
  now = { ...now, date: start + 5 };
  bar.changed();
  bar.push({ ...now, datasetId: "small", date: null });
  vi.advanceTimersByTime(5000);
  expect(entries.map((entry) => parseAddress(entry))).toEqual([
    now,
    { ...now, datasetId: "small", date: null },
  ]);
});

test("after letting go, the old view can't write over the address", () => {
  const bar = createAddressBar(browser);
  bar.follow(() => now);
  now = { ...now, date: start + 5 };
  bar.changed();
  bar.release();
  // The browser goes back, and the old view draws one more frame.
  entries = ["?dataset=small"];
  bar.changed();
  bar.flush();
  vi.advanceTimersByTime(5000);
  expect(entries).toEqual(["?dataset=small"]);
  expect(bar.current()).toBeNull();
});
