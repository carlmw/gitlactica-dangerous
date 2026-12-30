/**
 * How the date moves with screen time: a list of stretches, each at its own
 * steady pace. A stretch that ends on the date it started from stops the date.
 */
export type Stretch = {
  /** The date it ends on. It starts where the one before ends. */
  toDate: number;
  /** How long it takes on screen. */
  seconds: number;
  /** Whether this is a quiet period being skipped. */
  isSkipped?: boolean;
};

type Segment = {
  fromDate: number;
  toDate: number;
  fromTime: number;
  toTime: number;
  isSkipped: boolean;
};

/** Screen time is in seconds, from 0 to `duration`. */
export type TimeMap = {
  start: number;
  duration: number;
  /** In order, with no gaps in either date or time. */
  segments: Segment[];
};

export function createTimeMap(start: number, stretches: Iterable<Stretch>): TimeMap {
  const segments: Segment[] = [];
  let fromDate = start;
  let fromTime = 0;
  for (const { toDate, seconds, isSkipped = false } of stretches) {
    if (!(toDate >= fromDate) || !(seconds > 0)) {
      throw new RangeError(`A stretch can't go from ${fromDate} to ${toDate} in ${seconds} seconds.`);
    }
    const toTime = fromTime + seconds;
    segments.push({ fromDate, toDate, fromTime, toTime, isSkipped });
    fromDate = toDate;
    fromTime = toTime;
  }
  return { start, duration: fromTime, segments };
}

/** Dates are whole milliseconds, so going to a commit's date always includes it. */
export function dateAtTime(map: TimeMap, time: number) {
  const segment = segmentAt(map, time);
  if (!segment) return map.start;
  const { fromDate, toDate, fromTime, toTime } = segment;
  const share = Math.min(Math.max((time - fromTime) / (toTime - fromTime), 0), 1);
  return Math.round(fromDate + share * (toDate - fromDate));
}

/** Where the date stops, many times share it. This gives the first of them. */
export function timeAtDate({ start, segments, duration }: TimeMap, date: number) {
  if (date <= start) return 0;
  const segment = segments[firstIndex(segments, ({ toDate }) => toDate >= date)];
  if (!segment) return duration;
  const { fromDate, toDate, fromTime, toTime } = segment;
  if (date === toDate) return toTime;
  return fromTime + ((date - fromDate) / (toDate - fromDate)) * (toTime - fromTime);
}

export function isSkippingAtTime(map: TimeMap, time: number) {
  return segmentAt(map, time)?.isSkipped ?? false;
}

/** At a boundary, this is the segment that starts there. */
function segmentAt({ segments }: TimeMap, time: number) {
  const next = firstIndex(segments, ({ fromTime }) => fromTime > time);
  return segments[Math.max(next - 1, 0)];
}

/** The first segment to pass, given that every one after it passes too. */
function firstIndex(segments: Segment[], passes: (segment: Segment) => boolean) {
  let low = 0;
  let high = segments.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (passes(segments[middle] as Segment)) high = middle;
    else low = middle + 1;
  }
  return low;
}
