import type { Clo, CloPloMapping, Course, Plo } from './api';

// Year level and semester come from the program's curriculum, when known.
type CourseWithClos = Course & { clos: Clo[]; yearLevel?: number | null; term?: string | null };

export interface CourseBreakdown {
  courseCode: string;
  courseTitle: string;
  yearLevel: number | null;
  term: string | null;
  countsByLevelId: Record<string, number>;
}

export interface PloSummaryRow {
  ploId: string;
  ploCode: string;
  ploDescription: string;
  countsByLevelId: Record<string, number>;
  courses: CourseBreakdown[];
}

export function totalCount(countsByLevelId: Record<string, number>): number {
  return Object.values(countsByLevelId).reduce((sum, n) => sum + n, 0);
}

export function buildPloSummary(
  plos: Plo[],
  courses: CourseWithClos[],
  mappings: CloPloMapping[],
): PloSummaryRow[] {
  const courseCodeByCloId = new Map<string, string>();
  const titleByCode = new Map<string, string>();
  const whenByCode = new Map<string, { yearLevel: number | null; term: string | null }>();
  for (const course of courses) {
    titleByCode.set(course.code, course.title);
    whenByCode.set(course.code, { yearLevel: course.yearLevel ?? null, term: course.term ?? null });
    for (const clo of course.clos) {
      courseCodeByCloId.set(clo.id, course.code);
    }
  }

  const rows = new Map<string, PloSummaryRow>();
  for (const plo of plos) {
    rows.set(plo.id, {
      ploId: plo.id,
      ploCode: plo.code,
      ploDescription: plo.description,
      countsByLevelId: {},
      courses: [],
    });
  }

  const courseBreakdownByPlo = new Map<string, Map<string, CourseBreakdown>>();

  for (const m of mappings) {
    const row = rows.get(m.ploId);
    if (!row) continue;
    row.countsByLevelId[m.mappingLevelId] = (row.countsByLevelId[m.mappingLevelId] ?? 0) + 1;

    const courseCode = courseCodeByCloId.get(m.cloId);
    if (!courseCode) continue;

    let byCourse = courseBreakdownByPlo.get(m.ploId);
    if (!byCourse) {
      byCourse = new Map();
      courseBreakdownByPlo.set(m.ploId, byCourse);
    }
    let entry = byCourse.get(courseCode);
    if (!entry) {
      entry = { courseCode, courseTitle: titleByCode.get(courseCode) ?? '', ...(whenByCode.get(courseCode) ?? { yearLevel: null, term: null }), countsByLevelId: {} };
      byCourse.set(courseCode, entry);
    }
    entry.countsByLevelId[m.mappingLevelId] = (entry.countsByLevelId[m.mappingLevelId] ?? 0) + 1;
  }

  for (const [ploId, byCourse] of courseBreakdownByPlo) {
    const row = rows.get(ploId);
    if (row) {
      row.courses = [...byCourse.values()].sort((a, b) =>
        a.courseCode.localeCompare(b.courseCode),
      );
    }
  }

  return [...rows.values()];
}
