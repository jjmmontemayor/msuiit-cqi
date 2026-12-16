import { USER_NAMES_LIST, UserNames } from '@/components/user-names';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { apiFetch, type Program, type ProgramCqiReport } from '@/lib/api';

const field =
  'mt-1 block w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900';

// Sections 2-5 of the program report, for a saved assessment period.
export function ReportSections({
  program,
  report,
  saved,
  canEdit,
}: {
  program: Program;
  report: ProgramCqiReport;
  saved: boolean;
  canEdit: boolean;
}) {
  const { startYear, endYear } = report;
  const path = `/programs/${program.code}/cqi`;
  const period = `startYear=${startYear}&endYear=${endYear}`;

  async function save(formData: FormData) {
    'use server';
    const str = (key: string) => String(formData.get(key) ?? '').trim();
    const ploIds = formData.getAll('ploId').map(String);
    await apiFetch(`/programs/${program.id}/cqi`, {
      method: 'PUT',
      body: JSON.stringify({
        startYear,
        endYear,
        cycle: report.cycle,
        previousChanges: str('previousChanges'),
        assessmentRevisions: str('assessmentRevisions'),
        submittedBy: str('submittedBy'),
        reviewedBy: str('reviewedBy'),
        approvedBy: str('approvedBy'),
        submittedDate: str('submittedDate'),
        reviewedDate: str('reviewedDate'),
        approvedDate: str('approvedDate'),
        outcomes: ploIds.map((ploId) => ({
          ploId,
          analysis: str(`analysis_${ploId}`),
          recommendation: str(`recommendation_${ploId}`),
        })),
      }),
    });
    revalidatePath(path);
    redirect(`${path}?${period}&saved=1`);
  }

  const noIndicatorMappings = report.outcomes.every((o) =>
    o.indicators.every((i) => i.courses.length === 0),
  );

  return (
    <form key={JSON.stringify(report)} action={save}>
    <fieldset disabled={!canEdit} className="min-w-0 space-y-8">
      {(
        [
          [
            'previousChanges',
            '2. Previous changes made to the program',
            'Changes implemented in this period in response to the previous assessment. Mention the evidence to attach as an appendix.',
          ],
          [
            'assessmentRevisions',
            '3. Revisions made to the assessment process',
            'Revisions made for this reporting cycle, or planned for later ones.',
          ],
        ] as const
      ).map(([name, title, hint]) => (
        <section key={name}>
          <h2 className="text-lg font-medium">{title}</h2>
          <p className="text-sm text-neutral-500">{hint}</p>
          <textarea
            name={name}
            rows={4}
            aria-label={title}
            defaultValue={report[name] ?? ''}
            className={field}
          />
        </section>
      ))}

      <section className="space-y-3">
        <h2 className="text-lg font-medium">4. Assessment of outcomes</h2>
        <p className="text-sm text-neutral-500">
          Results come from the scores of the CLOs mapped to each performance
          indicator, for A.Y. {startYear}&ndash;{endYear}.
        </p>
        {noIndicatorMappings && (
          <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
            No CLO is mapped to a performance indicator yet, so there are no
            results. Set the mappings in the CLO-PI Mapping tab.
          </p>
        )}
        {report.outcomes.map((o) => {
          const assessed = o.indicators.some((i) => i.courses.length > 0);
          return (
            <details
              key={o.ploId}
              open={assessed}
              className="rounded-md border border-neutral-200 p-4 dark:border-neutral-800"
            >
              <summary className="cursor-pointer text-sm">
                <span className="font-medium">{o.code}</span> {o.description}
                {!assessed && (
                  <span className="ml-2 text-neutral-500">(not assessed)</span>
                )}
              </summary>
              <input type="hidden" name="ploId" value={o.ploId} />

              <div className="mt-3 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-neutral-100 text-left dark:bg-neutral-900">
                    <tr>
                      <th className="px-3 py-1.5">Performance indicator</th>
                      <th className="px-3 py-1.5">Key course</th>
                      <th className="px-3 py-1.5">Assessment methods</th>
                      <th className="px-3 py-1.5">Benchmark / target</th>
                      <th className="px-3 py-1.5">Results</th>
                    </tr>
                  </thead>
                  <tbody>
                    {o.indicators.flatMap((pi) =>
                      (pi.courses.length ? pi.courses : [null]).map((c, i) => (
                        <tr
                          key={`${pi.code}-${c?.courseCode ?? 'none'}`}
                          className="border-t border-neutral-200 align-top dark:border-neutral-800"
                        >
                          <td className="px-3 py-1.5">
                            {i === 0 && `${pi.code}: ${pi.description}`}
                          </td>
                          <td className="px-3 py-1.5">{c?.courseCode ?? '—'}</td>
                          <td className="px-3 py-1.5">
                            {c?.methods.join(', ') || '—'}
                          </td>
                          <td className="px-3 py-1.5">
                            {c
                              ? `${c.targetPercentage}% score at least ${c.benchmarkScore}`
                              : '—'}
                          </td>
                          <td className="px-3 py-1.5">
                            {!c ? (
                              <span className="text-neutral-500">
                                Not assessed
                              </span>
                            ) : c.percentage === null ? (
                              <span className="text-neutral-500">
                                No scores in this period
                              </span>
                            ) : (
                              <span
                                className={
                                  c.targetMet
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-red-600 dark:text-red-400'
                                }
                              >
                                {c.percentage}% ({c.reached}/{c.assessed}),{' '}
                                {c.targetMet ? 'met' : 'not met'}
                              </span>
                            )}
                          </td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>

              <label className="mt-3 block text-sm">
                Analysis (process, faculty discussion, strengths and weaknesses)
                <textarea
                  name={`analysis_${o.ploId}`}
                  rows={3}
                  defaultValue={o.analysis ?? ''}
                  className={field}
                />
              </label>
              <label className="mt-3 block text-sm">
                Recommendation for improvements
                <textarea
                  name={`recommendation_${o.ploId}`}
                  rows={3}
                  defaultValue={o.recommendation ?? ''}
                  className={field}
                />
              </label>
            </details>
          );
        })}
      </section>

      <section>
        <h2 className="text-lg font-medium">5. Approval (printed names)</h2>
        {canEdit && <UserNames />}
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {(
            [
              ['submitted', 'Submitted by (department curriculum committee)', report.submittedBy, report.submittedDate],
              ['reviewed', 'Reviewed by (college curriculum committee)', report.reviewedBy, report.reviewedDate],
              ['approved', 'Approved by (dean)', report.approvedBy, report.approvedDate],
            ] as const
          ).map(([key, label, name, date]) => (
            <div key={key} className="space-y-2">
              <label className="block text-sm">
                {label}
                <input
                  name={`${key}By`}
                  list={USER_NAMES_LIST}
                  autoComplete="off"
                  defaultValue={name ?? ''}
                  className={field}
                />
              </label>
              <label className="block text-sm">
                Date
                <input
                  name={`${key}Date`}
                  type="date"
                  defaultValue={date ?? ''}
                  className={field}
                />
              </label>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        {canEdit && (
        <button
          type="submit"
          className="rounded-md bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
        >
          Save report
        </button>
        )}
        <a
          href={`${path}/export?${period}`}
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
  );
}
