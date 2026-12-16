import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { apiFetch, type CourseSurvey } from '@/lib/api';
import { CopyLink } from './copy-link';
import { DeleteButton } from '@/components/icon-buttons';
import { cloShade } from '@/lib/clo-shades';
import { ConfirmForm } from '@/app/admin/programs/[id]/courses/[courseId]/learning-plan/confirm-form';

const button =
  'rounded-md border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900';

// Student CLO surveys of one syllabus: make a link, watch the answers.
export async function Surveys({
  path,
  offeringId,
  clos,
}: {
  path: string;
  offeringId: string;
  clos: { id: string; code: string; description: string }[];
}) {
  const surveys = await apiFetch<CourseSurvey[]>(
    `/course-offerings/${offeringId}/surveys`,
  );
  const requestHeaders = await headers();
  const host = requestHeaders.get('host');
  const protocol =
    requestHeaders.get('x-forwarded-proto') ??
    (host?.startsWith('localhost') ? 'http' : 'https');

  async function create(formData: FormData) {
    'use server';
    const type = String(formData.get('type'));
    const items = formData
      .getAll('cloCode')
      .map(String)
      .map((cloCode) => ({
        cloCode,
        text: String(formData.get(`text_${cloCode}`) ?? '').trim(),
      }))
      .filter((i) => i.text);
    await apiFetch(`/course-offerings/${offeringId}/surveys`, {
      method: 'POST',
      body: JSON.stringify({ type, ...(type === 'SPECIFIC' ? { items } : {}) }),
    });
    revalidatePath(path);
  }

  async function setOpen(surveyId: string, isOpen: boolean) {
    'use server';
    await apiFetch(`/surveys/${surveyId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isOpen }),
    });
    revalidatePath(path);
  }

  async function remove(surveyId: string) {
    'use server';
    await apiFetch(`/surveys/${surveyId}`, { method: 'DELETE' });
    revalidatePath(path);
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-medium">Student survey</h2>
        <p className="text-sm text-neutral-500">
          Anyone with a link can answer, without a name, so one student could
          answer twice. Close the survey when you have what you need. Results
          appear in the PDF apart from the graded scores.
        </p>
      </div>

      {surveys.map((survey, index) => (
        <div
          key={survey.id}
          className={`space-y-3 rounded-md border p-4 ${cloShade(index)}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">
              {survey.type === 'SPECIFIC' ? 'Course-specific' : 'Generic'} survey
              {' · '}
              {survey.responseCount} response
              {survey.responseCount === 1 ? '' : 's'}
              {' · '}
              opened {survey.openCount} time{survey.openCount === 1 ? "" : "s"}
              {' · '}
              {survey.isOpen ? 'open' : 'closed'}
            </span>
            <div className="flex items-center gap-2">
              <form action={setOpen.bind(null, survey.id, !survey.isOpen)}>
                <button type="submit" className={button}>
                  {survey.isOpen ? 'Close survey' : 'Reopen'}
                </button>
              </form>
              {survey.responseCount === 0 && (
                <ConfirmForm
                  action={remove.bind(null, survey.id)}
                  message="Delete this survey? Its link will stop working."
                >
                  <DeleteButton title="Delete survey" />
                </ConfirmForm>
              )}
            </div>
          </div>
          <CopyLink url={`${protocol}://${host}/survey/${survey.token}`} />
          {survey.responseCount > 0 && (
            <table className="w-full text-sm">
              <thead className="bg-neutral-100 text-left dark:bg-neutral-900">
                <tr>
                  <th className="px-3 py-1.5">Statement</th>
                  <th className="px-3 py-1.5">Mean (of 5)</th>
                  <th className="px-3 py-1.5">Agree or strongly agree</th>
                </tr>
              </thead>
              <tbody>
                {survey.results.map((r, i) => (
                  <tr
                    key={i}
                    className="border-t border-neutral-200 dark:border-neutral-800"
                  >
                    <td className="px-3 py-1.5">
                      {r.cloCode ? `${r.cloCode}: ` : ''}
                      {r.text}
                    </td>
                    <td className="px-3 py-1.5">{r.mean}</td>
                    <td className="px-3 py-1.5">{r.percentAgree}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {survey.comments.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer">
                Comments ({survey.comments.length})
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {survey.comments.map((c, i) => (
                  <li key={i} className="whitespace-pre-line">
                    {c}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ))}

      {clos.length > 0 && (
        <details className="rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
          <summary className="cursor-pointer text-sm font-medium">
            New course-specific survey (statements from this course&apos;s CLOs)
          </summary>
          <form action={create} className="mt-3 space-y-3">
            <input type="hidden" name="type" value="SPECIFIC" />
            {clos.map((clo) => (
              <label key={clo.id} className="block text-sm">
                {clo.code}
                <input type="hidden" name="cloCode" value={clo.code} />
                <textarea
                  name={`text_${clo.code}`}
                  rows={2}
                  maxLength={1000}
                  defaultValue={clo.description}
                  className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
                />
              </label>
            ))}
            <button type="submit" className={button}>
              Generate link
            </button>
          </form>
        </details>
      )}
      <form action={create}>
        <input type="hidden" name="type" value="GENERIC" />
        <button type="submit" className={button}>
          Generate generic survey link
        </button>
      </form>
    </section>
  );
}
