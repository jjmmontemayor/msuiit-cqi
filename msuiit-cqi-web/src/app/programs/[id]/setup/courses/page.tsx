import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  apiFetch,
  ApiError,
  type Course,
  type CurriculumCourse,
  type Program,
} from '@/lib/api';
import {
  addCourseToProgram,
  setPloAssessmentTarget,
  deleteCourseFromProgram,
} from '@/app/actions';
import { electiveLabels } from '@/lib/electives';
import { DeleteButton } from '@/components/icon-buttons';
import { ConfirmForm } from '@/app/programs/[id]/courses/[courseId]/learning-plan/confirm-form';
import { AddCoursePanel } from '@/app/programs/[id]/courses/add-course-panel';

export const dynamic = 'force-dynamic';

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

export default async function ProgramCoursesSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const program = await getProgram(id);

  const [curriculumCourses, allCourses] = await Promise.all([
    apiFetch<CurriculumCourse[]>(`/curriculum-courses?programId=${program.id}`),
    apiFetch<Course[]>('/courses'),
  ]);

  const electives = electiveLabels(curriculumCourses);
  const linkedCourseIds = new Set(curriculumCourses.map((cc) => cc.courseId));
  const availableCourses = allCourses.filter((c) => !linkedCourseIds.has(c.id));


  return (
    <>
      <section>
        <h2 className="text-lg font-medium">Courses in Program</h2>
        {curriculumCourses.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-500">No courses yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-neutral-200 rounded-md border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
            {curriculumCourses.map((cc) => (
              <li key={cc.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <Link
                  href={`/programs/${program.code}/courses/${cc.course.id}`}
                  className="text-sm hover:underline"
                >
                  <span className="font-medium">{cc.course.code}</span>
                  <span className="ml-2 text-neutral-600 dark:text-neutral-400">
                    {cc.course.title}
                  </span>
                  <span className="ml-2 text-neutral-400">
                    ({cc.course.clos.length} CLO{cc.course.clos.length === 1 ? '' : 's'})
                  </span>
                  {cc.yearLevel != null && (
                    <span className="ml-2 text-neutral-400">Y{cc.yearLevel}</span>
                  )}
                  {cc.term && <span className="ml-2 text-neutral-400">{cc.term}</span>}
                  {electives.get(cc.id) && (
                    <span className="ml-2 text-neutral-400">{electives.get(cc.id)}</span>
                  )}
                  {cc.isPloAssessmentTarget && (
                    <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                      PLO Assessment
                    </span>
                  )}
                </Link>
                <div className="flex shrink-0 items-center gap-3">
                  <form
                    action={setPloAssessmentTarget.bind(
                      null,
                      program.id,
                      cc.id,
                      !cc.isPloAssessmentTarget,
                    )}
                  >
                    <button
                      type="submit"
                      className="text-sm text-neutral-500 hover:underline dark:text-neutral-400"
                    >
                      {cc.isPloAssessmentTarget
                        ? 'Unmark PLO assessment'
                        : 'Mark for PLO assessment'}
                    </button>
                  </form>
                  <ConfirmForm
                    action={deleteCourseFromProgram.bind(null, program.id, cc.id)}
                    message={`Delete ${cc.course.code}? It is removed from this program, and from the catalog if no other program uses it.`}
                    >
                    <DeleteButton />
                  </ConfirmForm>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3">
          <AddCoursePanel
            open
            availableCourses={availableCourses}
            linkedCodes={curriculumCourses.map((cc) => cc.course.code)}
            action={addCourseToProgram.bind(null, program.id)}
          />
        </div>
      </section>
    </>
  );
}
