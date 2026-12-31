/** How many of the items at the start of a list pass, given that none after them do. */
export function countWhere<T>(items: readonly T[], passes: (item: T, index: number) => boolean) {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (passes(items[middle] as T, middle)) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** How many of these ascending times are at or before `time`. */
export function countUpTo(times: readonly number[], time: number) {
  return countWhere(times, (each) => each <= time);
}
