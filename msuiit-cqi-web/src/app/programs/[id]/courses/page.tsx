import { notFound } from "next/navigation";
import {
  apiFetch,
  ApiError,
  type Course,
  type CourseCategory,
  type CurriculumCourse,
  type Program,
} from "@/lib/api";
import {
  addCourseToProgram,
  updateCourseDetails,
  setCourseCategory,
  setCourseSchedule,
  deleteCourseFromProgram,
} from "@/app/actions";
import { CategorySelect } from "@/app/programs/[id]/courses/category-select";
import { electiveLabels } from "@/lib/electives";
import { termLabel } from "@/lib/term-labels";
import { AddCoursePanel } from "@/app/programs/[id]/courses/add-course-panel";
import { CourseTableRow } from "@/app/programs/[id]/courses/course-table-row";
import { rowTone, YEAR_SWATCHES } from "@/app/programs/[id]/courses/row-tone";

export const dynamic = "force-dynamic";

async function getProgram(id: string): Promise<Program> {
  try {
    return await apiFetch<Program>(`/programs/${id}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }
}

const CATEGORY_LABELS: Record<CourseCategory, string> = {
  MAJOR: "Major",
  MINOR: "Minor",
  ELECTIVE: "Elective",
};

// Semesters every year card always offers as drop targets; Summer only shows
// when a course is placed there.
const STANDARD_TERMS = ["1st Sem", "2nd Sem"];
const MIN_YEARS = 4;

// A course in an elective group counts as elective unless explicitly categorized.
function effectiveCategory(cc: CurriculumCourse): CourseCategory | null {
  return cc.category ?? (cc.electiveGroup ? "ELECTIVE" : null);
}

function units(cc: CurriculumCourse): number {
  return cc.course.credits ?? 0;
}

// Unit totals over active courses only.
function summarize(list: CurriculumCourse[]) {
  const t = { total: 0, MAJOR: 0, MINOR: 0, ELECTIVE: 0, uncategorized: 0 };
  for (const cc of list) {
    if (!cc.isActive) continue;
    t.total += units(cc);
    const category = effectiveCategory(cc);
    if (category) t[category] += units(cc);
    else t.uncategorized += units(cc);
  }
  return t;
}


function termRank(term: string): number {
  const i = STANDARD_TERMS.indexOf(term);
  return i === -1 ? STANDARD_TERMS.length : i;
}

export default async function ProgramCoursesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ courseError?: string }>;
}) {
  const { id } = await params;
  const { courseError } = await searchParams;
  const program = await getProgram(id);
  const [curriculumCourses, allCourses] = await Promise.all([
    apiFetch<CurriculumCourse[]>(`/curriculum-courses?programId=${program.id}`),
    apiFetch<Course[]>("/courses"),
  ]);
  const linkedIds = new Set(curriculumCourses.map((cc) => cc.courseId));
  const availableCourses = allCourses.filter((c) => !linkedIds.has(c.id));

  const totals = summarize(curriculumCourses);
  const electives = electiveLabels(curriculumCourses);

  const sortedCourses = [...curriculumCourses].sort(
    (a, b) =>
      (a.yearLevel ?? 99) - (b.yearLevel ?? 99) ||
      termRank(a.term ?? "") - termRank(b.term ?? "") ||
      a.course.code.localeCompare(b.course.code),
  );

  // Year -> term -> courses. Years 1..4 and the two standard semesters always
  // exist so an empty card can still receive a dropped course.
  const maxYear = Math.max(
    MIN_YEARS,
    ...curriculumCourses.map((cc) => cc.yearLevel ?? 0),
  );
  const years: (number | null)[] = Array.from(
    { length: maxYear },
    (_, i) => i + 1,
  );
  if (curriculumCourses.some((cc) => cc.yearLevel == null)) years.push(null);

  const yearBlocks = years.map((yearLevel) => {
    const inYear = curriculumCourses.filter(
      (cc) => (cc.yearLevel ?? null) === yearLevel,
    );
    const termNames = new Set<string>(yearLevel == null ? [] : STANDARD_TERMS);
    for (const cc of inYear) termNames.add(cc.term ?? "");
    const terms = [...termNames]
      .sort((a, b) => termRank(a) - termRank(b) || a.localeCompare(b))
      .map((term) => ({
        term,
        courses: inYear
          .filter((cc) => (cc.term ?? "") === term)
          .sort((a, b) => a.course.code.localeCompare(b.course.code)),
      }));
    return { yearLevel, courses: inYear, terms };
  });

  // Average over semesters that actually carry units (skips the unassigned bucket).
  const termTotals = yearBlocks
    .filter((y) => y.yearLevel != null)
    .flatMap((y) => y.terms.filter((t) => t.term))
    .map((t) => summarize(t.courses).total)
    .filter((n) => n > 0);
  const avgPerSemester = termTotals.length
    ? Math.round(
        (termTotals.reduce((a, b) => a + b, 0) / termTotals.length) * 10,
      ) / 10
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Courses — {program.code}</h1>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          All courses in one table, ordered by year level and semester. Click
          the pencil on a course to edit or delete it.
        </p>
      </div>

      {courseError && (
        <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          {courseError}
        </p>
      )}

      <AddCoursePanel
        availableCourses={availableCourses}
        linkedCodes={curriculumCourses.map((cc) => cc.course.code)}
        action={addCourseToProgram.bind(null, program.id)}
      />

      {curriculumCourses.length > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {(
            [
              ["Total units", totals.total],
              ["Avg units / semester", avgPerSemester],
              ["Major", totals.MAJOR],
              ["Minor", totals.MINOR],
              ["Elective", totals.ELECTIVE],
            ] as const
          ).map(([label, value]) => (
            <div
              key={label}
              className="rounded-md border border-neutral-200 p-4 dark:border-neutral-800"
            >
              <div className="text-2xl font-semibold">{value}</div>
              <div className="text-sm text-neutral-500">{label}</div>
            </div>
          ))}
        </div>
      )}
      {totals.uncategorized > 0 && (
        <p className="text-xs text-neutral-500">
          {totals.uncategorized} unit{totals.uncategorized === 1 ? "" : "s"} not
          yet categorized as major, minor or elective — set a category on each
          course below.
        </p>
      )}

      {curriculumCourses.length === 0 ? (
        <p className="text-sm text-neutral-500">
          No courses yet &mdash; use &ldquo;Add course&rdquo; above.
        </p>
      ) : (
        <div className="space-y-2">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
            {YEAR_SWATCHES.map(([year, swatch]) => (
              <span key={year} className="flex items-center gap-1.5">
                <span className={`inline-block h-3 w-3 rounded-sm ${swatch}`} />
                Year {year}
              </span>
            ))}
            <span>
              Lighter shade = semester 1, deeper = semester 2, deepest = Summer
            </span>
          </p>
          <div className="overflow-x-auto rounded-md border border-neutral-200 dark:border-neutral-800">
            <table className="min-w-full text-sm">
              <thead className="bg-neutral-100 dark:bg-neutral-900">
                <tr>
                  <th className="px-3 py-2 text-left">Code</th>
                  <th className="px-3 py-2 text-left">Title</th>
                  <th className="px-3 py-2 text-left">Year level</th>
                  <th className="px-3 py-2 text-left">Semester</th>
                  <th className="px-3 py-2 text-right">Units</th>
                  <th className="px-3 py-2 text-left">Category</th>
                  <th className="w-10 px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {sortedCourses.map((cc) => {
                  const category = effectiveCategory(cc);
                  return (
                    <CourseTableRow
                      key={cc.id}
                      id={cc.id}
                      yearLevel={cc.yearLevel ?? null}
                      term={cc.term ?? null}
                      credits={cc.course.credits ?? null}
                      href={`/programs/${program.code}/courses/${cc.course.id}?from=courses`}
                      code={cc.course.code}
                      title={cc.course.title}
                      electiveGroup={electives.get(cc.id) ?? null}
                      yearLabel={cc.yearLevel == null ? "—" : String(cc.yearLevel)}
                      termLabel={termLabel(cc.term)}
                      unitsLabel={`${cc.course.credits ?? "—"}`}
                      tone={rowTone(cc.yearLevel ?? null, cc.term ?? null)}
                      categoryLabel={
                        category ? CATEGORY_LABELS[category] : "Uncategorized"
                      }
                      detailsAction={updateCourseDetails.bind(
                        null,
                        program.id,
                        cc.course.id,
                      )}
                      deleteAction={deleteCourseFromProgram.bind(
                        null,
                        program.id,
                        cc.id,
                      )}
                      scheduleAction={setCourseSchedule.bind(
                        null,
                        program.id,
                        cc.id,
                      )}
                      categoryEditor={
                        <CategorySelect
                          action={setCourseCategory.bind(
                            null,
                            program.id,
                            cc.id,
                          )}
                          value={cc.category}
                          emptyLabel={
                            cc.electiveGroup
                              ? "Elective (auto)"
                              : "Uncategorized"
                          }
                          label={`Category for ${cc.course.code}`}
                        />
                      }
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
