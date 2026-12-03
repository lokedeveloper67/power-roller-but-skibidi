/**
 * Delays (ms) between each name flip in the slot spin.
 * Starts very fast and slows down, totalling roughly 2.5 seconds.
 */
export function spinSchedule(totalMs = 2600, startMs = 35, growth = 1.13): number[] {
  const delays: number[] = [];
  let delay = startMs;
  let sum = 0;
  while (sum + delay <= totalMs) {
    delays.push(Math.round(delay));
    sum += delay;
    delay *= growth;
  }
  return delays;
}
