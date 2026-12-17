import type { CurriculumCourse } from '@/lib/api';

const TERM_ORDER = ['1st Sem', '2nd Sem', 'Summer'];

// Electives are numbered in curriculum order (year, then semester, then code):
// "Elective 1", "Elective 2", ... A course counts as an elective when its
// category is Elective, or when it has no category but an older elective group.
export function electiveLabels(courses: CurriculumCourse[]): Map<string, string> {
  const electives = courses
    .filter((cc) => (cc.category ?? (cc.electiveGroup ? 'ELECTIVE' : null)) === 'ELECTIVE')
    .sort(
      (a, b) =>
        (a.yearLevel ?? 99) - (b.yearLevel ?? 99) ||
        (TERM_ORDER.indexOf(a.term ?? '') + 1 || 99) -
          (TERM_ORDER.indexOf(b.term ?? '') + 1 || 99) ||
        a.course.code.localeCompare(b.course.code),
    );
  return new Map(electives.map((cc, i) => [cc.id, `Elective ${i + 1}`]));
}
