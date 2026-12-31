/** Turns steady progress from 0 to 1 into progress that starts and stops gently. */
export function ease(progress: number) {
  return progress * progress * (3 - 2 * progress);
}
