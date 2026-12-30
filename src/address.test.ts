import { describe, expect, test } from "vitest";
import { type Address, formatAddress, parseAddress } from "./address";
import { datasets } from "./history/datasets";
import { DAY, HOUR } from "./settings";

const defaults: Address = {
  datasetId: "typical",
  date: null,
  speed: 6 * HOUR,
  skipsQuiet: true,
  planetId: null,
};
const example: Address = {
  datasetId: "small",
  date: Date.UTC(2026, 2, 6, 14, 22, 5, 7),
  speed: DAY,
  skipsQuiet: false,
  planetId: "web",
};

test("an address is readable", () => {
  expect(formatAddress(example)).toBe(
    "?dataset=small&date=2026-03-06T14:22:05.007Z&speed=1d&skip=off&planet=web",
  );
});

test("an address gives back exactly what it was made from", () => {
  expect(parseAddress(formatAddress(example))).toEqual(example);
  expect(parseAddress(formatAddress(defaults))).toEqual(defaults);
  for (const { time } of datasets.typical.create().events) {
    const address = { ...defaults, date: time + 1 };
    expect(parseAddress(formatAddress(address))).toEqual(address);
  }
  const odd = { ...defaults, planetId: "a&b=c #?/é+%" };
  expect(parseAddress(formatAddress(odd))).toEqual(odd);
});

test("anything missing gets its default", () => {
  expect(parseAddress("")).toEqual(defaults);
  expect(parseAddress("?speed=1w")).toEqual({ ...defaults, speed: 7 * DAY });
});

test.each([
  ["?dataset=huge"],
  ["?dataset=toString"],
  ["?dataset=&date=&speed=&skip=&planet="],
  ["?date=yesterday"],
  ["?date=2026-02-30"],
  ["?date=2026-13-01T00:00:00.000Z"],
  ["?date=2026-07-01T25:00"],
  ["?date=1"],
  ["?speed=6"],
  ["?speed=-1h"],
  ["?skip=maybe"],
  ["?%E0%A4%A=%&&&=="],
  ["?ship=someone"],
])("%s falls back to the defaults", (search) => {
  expect(parseAddress(search)).toEqual(defaults);
});

test("one bad value doesn't affect the others", () => {
  expect(parseAddress("?dataset=small&date=never&speed=1d&skip=off&planet=web")).toEqual({
    ...example,
    date: null,
  });
});

describe("a date typed by hand", () => {
  test.each([
    ["2026-07-04", Date.UTC(2026, 6, 4)],
    ["2026-07-04T09:30", Date.UTC(2026, 6, 4, 9, 30)],
    ["2026-07-04T09:30:15Z", Date.UTC(2026, 6, 4, 9, 30, 15)],
  ])("%s is read as UTC", (text, date) => {
    expect(parseAddress(`?date=${text}`).date).toBe(date);
  });
});
