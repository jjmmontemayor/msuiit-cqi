import { USER_NAMES_LIST, UserNames } from '@/components/user-names';
import Link from 'next/link';
import { canEditProgram, getMe } from '@/lib/me';
import { notFound } from 'next/navigation';
import {
  apiFetch,
  ApiError,
  type AcademicTerm,
  type Course,
  type CourseCqiReport,
  type CourseOffering,
  type Program,
} from '@/lib/api';
import { AttainmentUploadForm } from '../attainment-upload-form';
import { DownloadAttainmentTemplate } from '../download-attainment-template';
import { saveCourseCqi } from './actions';
import { Surveys } from './surveys';

export const dynamic = 'force-dynamic';

const field =
  'mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900';
const button =
  'rounded-md bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300';

const REFLECTIONS = [
  ['successFactors', 'What contributed to student success and/or lack of success?'],
  ['expectationsMet', 'Did student achievement of outcomes meet your expectations for successfully teaching to each outcome?'],
  ['adjustments', 'Based on your answers above, what course adjustments are warranted (curricular, pedagogical, student instruction, etc.)?'],
  ['resources', 'What resources would be required for those adjustments (materials, training, equipment, etc.)? What budget implications result?'],
  ['previousResults', 'Describe the results of any adjustments made from the last assessment of this course (if applicable) and their effectiveness.'],
] as const;

const ACTION_COLUMNS = [
  ['actionTaken', 'CQI action taken (second or continuing cycle)'],
  ['issue', 'Issues or problems on student learning / results'],
  ['suggestion', 'Suggestions for improvement'],
  ['outcomes', 'CLO / PLO involved'],
] as const;

async function get<T>(path: string): Promise<T> {
  try {
    return await apiFetch<T>(path);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

export default async function CourseCqiPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; courseId: string }>;
  searchParams: Promise<{ offeringId?: string; saved?: string; edit?: string }>;
}) {
  const { id, courseId } = await params;
  const { offeringId, saved, edit } = await searchParams;
  if (!offeringId) notFound();

  const [program, course, offering, academicTerms, report] = await Promise.all([
    get<Program>(`/programs/${id}`),
    get<Course>(`/courses/${courseId}`),
    get<CourseOffering>(`/course-offerings/${offeringId}`),
    get<AcademicTerm[]>('/academic-terms'),
    get<CourseCqiReport>(`/course-offerings/${offeringId}/cqi`),
  ]);

  // The report opens read-only, like the syllabus; uploading scores, surveys and
  // changes to the report need Edit.
  const mayEdit = canEditProgram(await getMe(), program.id);
  const canEdit = mayEdit && edit === '1';
  const courseUrl = `/programs/${program.id}/courses/${course.id}`;
  // The saved rows plus blank ones to add more.
  const actionRows = [
    ...report.actions,
    ...Array.from({ length: 3 }, () => null),
  ];

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`${courseUrl}?offeringId=${offeringId}${canEdit ? '&edit=1' : ''}`}
          className="text-sm text-neutral-500 hover:underline"
        >
          &larr; Syllabus
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">
          CQI report: {course.code} — {course.title}
        </h1>
        <p className="mt-1 text-neutral-600 dark:text-neutral-400">
          {offering.academicTerm.label}
          {offering.section ? ` — ${offering.section}` : ''}
          {offering.instructorName ? ` (${offering.instructorName})` : ''}
          {' · '}
          {report.population} student{report.population === 1 ? '' : 's'} with
          scores
        </p>
        {mayEdit && (
          <Link
            href={`${courseUrl}/cqi?offeringId=${offeringId}${canEdit ? '' : '&edit=1'}`}
            className="mt-3 inline-block rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
          >
            {canEdit ? 'View' : 'Edit and upload scores'}
          </Link>
        )}
      </div>

      {canEdit && (<>
      {report.clos.length > 0 && (
        <div>
          <h2 className="text-lg font-medium">Blank attainment sheet</h2>
          <p className="mb-2 text-sm text-neutral-500">
            For scores kept outside the grading sheet: fill it in, then upload it
            below.
          </p>
          <DownloadAttainmentTemplate
            courseCode={course.code}
            clos={report.clos}
          />
        </div>
      )}
      <AttainmentUploadForm
        programId={program.id}
        courseId={course.id}
        academicTerms={academicTerms}
        offerings={[offering]}
        offeringId={offeringId}
      />

      <Surveys
        path={`${courseUrl}/cqi`}
        offeringId={offeringId}
        clos={report.clos}
      />
      </>)}

      {canEdit && <UserNames />}

      <form
        key={JSON.stringify(report)}
        action={saveCourseCqi.bind(null, program.id, course.id, offeringId)}
      >
      <fieldset disabled={!canEdit} className="min-w-0 space-y-8">
        <section>
          <h2 className="text-lg font-medium">Session</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <label className="text-sm">
              CQI cycle
              <select name="cycle" defaultValue={report.cycle} className={field}>
                <option value="FIRST">First cycle</option>
                <option value="SECOND">Second cycle</option>
                <option value="CONTINUOUS">Continuous cycle</option>
              </select>
            </label>
            <label className="text-sm sm:col-span-3">
              Culminating outcome: students will be able to…
              <input
                name="culminatingOutcome"
                defaultValue={report.culminatingOutcome ?? ''}
                className={field}
              />
            </label>
          </div>
        </section>

        <section>
          <h2 className="text-lg font-medium">Assessment strategy</h2>
          {report.clos.length === 0 ? (
            <p className="mt-2 text-sm text-neutral-500">
              This course has no CLOs yet.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-md border border-neutral-200 dark:border-neutral-800">
              <table className="min-w-full text-sm">
                <thead className="bg-neutral-100 text-left dark:bg-neutral-900">
                  <tr>
                    <th className="px-3 py-1.5">CLO</th>
                    <th className="px-3 py-1.5">Methods of assessment</th>
                    <th className="px-3 py-1.5">Benchmark (score)</th>
                    <th className="px-3 py-1.5">Target (% of students)</th>
                    <th className="px-3 py-1.5">Achievement</th>
                  </tr>
                </thead>
                <tbody>
                  {report.clos.map((clo) => (
                    <tr
                      key={clo.id}
                      className="border-t border-neutral-200 dark:border-neutral-800"
                    >
                      <td className="px-3 py-1.5 font-medium" title={clo.description}>
                        {clo.code}
                        <input type="hidden" name="cloId" value={clo.id} />
                      </td>
                      <td className="px-3 py-1.5">
                        {clo.methods.join(', ') || '—'}
                      </td>
                      {(
                        [
                          ['benchmark', clo.benchmarkScore],
                          ['target', clo.targetPercentage],
                        ] as const
                      ).map(([name, value]) => (
                        <td key={name} className="px-3 py-1.5">
                          <input
                            name={`${name}_${clo.id}`}
                            type="number"
                            min={0}
                            max={100}
                            required
                            defaultValue={value}
                            aria-label={`${clo.code} ${name}`}
                            className="w-24 rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
                          />
                        </td>
                      ))}
                      <td className="px-3 py-1.5">
                        {clo.percentage === null ? (
                          <span className="text-neutral-500">No scores yet</span>
                        ) : (
                          <span
                            className={
                              clo.targetMet
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-600 dark:text-red-400'
                            }
                          >
                            {clo.percentage}% ({clo.reached}/{clo.assessed}),{' '}
                            {clo.targetMet ? 'met' : 'not met'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section>
          <h2 className="text-lg font-medium">Improvement monitor</h2>
          {report.actionsCarriedOver && (
            <p className="mt-1 text-sm text-amber-600 dark:text-amber-400">
              Issues and suggestions below come from the previous report of this
              course. Fill in the action taken and save to include them.
            </p>
          )}
          <div className="mt-3 space-y-2">
            {actionRows.map((action, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-4">
                {ACTION_COLUMNS.map(([name, label]) => (
                  <label key={name} className="text-xs text-neutral-500">
                    {i === 0 && label}
                    <textarea
                      name={name}
                      rows={2}
                      aria-label={label}
                      defaultValue={action?.[name] ?? ''}
                      className={field}
                    />
                  </label>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-medium">Reflections</h2>
          {REFLECTIONS.map(([name, question], i) => (
            <label key={name} className="block text-sm">
              {i + 1}. {question}
              <textarea
                name={name}
                rows={3}
                defaultValue={report[name] ?? ''}
                className={field}
              />
            </label>
          ))}
        </section>

        <section>
          <h2 className="text-lg font-medium">Approval (printed names)</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {(
              [
                ['preparedBy', 'Prepared by (faculty member)'],
                ['endorsedBy', 'Endorsed by (department QA committee)'],
                ['approvedBy', 'Approved by (department chairperson)'],
              ] as const
            ).map(([name, label]) => (
              <label key={name} className="text-sm">
                {label}
                <input
                  name={name}
                  list={USER_NAMES_LIST}
                  autoComplete="off"
                  defaultValue={report[name] ?? ''}
                  className={field}
                />
              </label>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          {canEdit && (
          <button type="submit" className={button}>
            Save report
          </button>
          )}
          <a
            href={`${courseUrl}/cqi/export?offeringId=${offeringId}`}
            className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
          >
            Download PDF
          </a>
          <span className="text-sm text-neutral-500">
            {saved ? 'Saved.' : 'The PDF shows what was last saved.'}
          </span>
        </div>
      </fieldset>
      </form>
    </div>
  );
}
