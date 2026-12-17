import type { CohortAdviser, Faculty } from '@/lib/api';

export interface Person {
  fullName: string;
  email: string;
}

// People who can be added as a batch's adviser: the program's faculty records
// and every registered account, minus anyone already advising that batch.
export function adviserOptions(
  faculty: Faculty[],
  directory: Person[],
  advisers: CohortAdviser[],
) {
  const assignedIds = new Set(advisers.map((a) => a.facultyId));
  const assignedEmails = new Set(
    advisers
      .map((a) => a.faculty.email?.toLowerCase())
      .filter((e): e is string => !!e),
  );
  const options: { value: string; label: string }[] = [];
  const seen = new Set<string>();
  for (const f of faculty) {
    if (!f.isActive || assignedIds.has(f.id)) continue;
    if (f.email) seen.add(f.email.toLowerCase());
    options.push({
      value: `faculty:${f.id}`,
      label: f.email ? `${f.name} (${f.email})` : f.name,
    });
  }
  for (const u of directory) {
    const email = u.email.toLowerCase();
    if (seen.has(email) || assignedEmails.has(email)) continue;
    options.push({
      value: `user:${u.email}|${u.fullName}`,
      label: `${u.fullName} (${u.email})`,
    });
  }
  return options.sort((a, b) => a.label.localeCompare(b.label));
}
