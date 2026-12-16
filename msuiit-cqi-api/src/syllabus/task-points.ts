// A shared task's points must add up to its max score. When one CLO's points
// change (or the max score does), the other CLOs' points are scaled to fill
// what remains, in proportion to what they had; rounding goes to the first.
export function spreadPoints(current: number[], total: number): number[] {
  if (current.length === 0) return [];
  const sum = current.reduce((a, b) => a + b, 0);
  const next = current.map((p) =>
    Math.floor(sum > 0 ? (p * total) / sum : total / current.length),
  );
  next[0] += total - next.reduce((a, b) => a + b, 0);
  return next;
}
