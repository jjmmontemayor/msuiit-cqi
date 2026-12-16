// Learning plan entries say how many weeks they run; their week labels follow
// from their order ("1", then "2 - 5", then "6").

// "Week 2", "2", "2-3" and "Week 2 - Week 3" all read back as a week range.
export function parseWeeks(label: string): [number, number] | null {
  const m = /^\s*(?:week\s*)?(\d+)\s*(?:[-–]\s*(?:week\s*)?(\d+))?\s*$/i.exec(
    label,
  );
  if (!m) return null;
  const from = Number(m[1]);
  const to = m[2] ? Number(m[2]) : from;
  return [from, Math.max(from, to)];
}

export function weekCount(label: string): number {
  const range = parseWeeks(label);
  return range ? range[1] - range[0] + 1 : 0;
}

// Weeks taken up by a plan's entries, or all but the one being edited.
export function weeksUsed(
  entries: { id: string; weekLabel: string }[],
  exceptId?: string,
): number {
  return entries.reduce(
    (sum, e) => (e.id === exceptId ? sum : sum + weekCount(e.weekLabel)),
    0,
  );
}

export function weekLabel(from: number, count: number): string {
  return count > 1 ? `${from} - ${from + count - 1}` : `${from}`;
}

// The entries, in order, whose label no longer matches their place. A label
// that isn't week numbers (such as "Midterm") is left alone and takes no weeks.
export function renumberedWeeks<T extends { id: string; weekLabel: string }>(
  entries: T[],
): { id: string; weekLabel: string }[] {
  let next = 1;
  return entries.flatMap(({ id, weekLabel: current }) => {
    const count = weekCount(current);
    if (!count) return [];
    const label = weekLabel(next, count);
    next += count;
    return label === current ? [] : [{ id, weekLabel: label }];
  });
}
