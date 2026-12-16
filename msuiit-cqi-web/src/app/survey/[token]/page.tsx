import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { apiFetch, ApiError, type SurveyForm } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Course learning outcome survey',
  robots: { index: false, follow: false },
};

const SCALE = [
  [1, 'Strongly disagree'],
  [2, 'Disagree'],
  [3, 'Neutral'],
  [4, 'Agree'],
  [5, 'Strongly agree'],
] as const;

export default async function SurveyPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const { token } = await params;
  const { result } = await searchParams;
  let survey: SurveyForm;
  try {
    survey = await apiFetch<SurveyForm>(`/survey-forms/${encodeURIComponent(token)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  async function submit(formData: FormData) {
    'use server';
    let outcome = 'sent';
    try {
      await apiFetch(`/survey-forms/${encodeURIComponent(token)}/responses`, {
        method: 'POST',
        body: JSON.stringify({
          ratings: survey.items.map((_, i) => Number(formData.get(`item_${i}`))),
          comment: String(formData.get('comment') ?? ''),
        }),
      });
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      outcome = 'failed';
    }
    redirect(`/survey/${encodeURIComponent(token)}?result=${outcome}`);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold">
          {survey.courseCode} — {survey.courseTitle}
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {survey.termLabel}
          {survey.section ? ` — ${survey.section}` : ''}
          {survey.instructorName ? ` (${survey.instructorName})` : ''}
        </p>
      </div>

      {result === 'sent' ? (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm dark:border-emerald-900 dark:bg-emerald-950/40">
          Thank you. Your answers were recorded.
        </p>
      ) : !survey.isOpen ? (
        <p className="text-sm">This survey is closed.</p>
      ) : (
        <form action={submit} className="space-y-4">
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Rate how much you agree with each statement. Your name is not
            recorded.
          </p>
          {result === 'failed' && (
            <p className="text-sm text-red-600 dark:text-red-400">
              Your answers could not be saved. Please try again.
            </p>
          )}
          {survey.items.map((item, i) => (
            <fieldset
              key={i}
              className="rounded-md border border-neutral-200 p-3 dark:border-neutral-800"
            >
              <legend className="px-1 text-sm font-medium">
                {i + 1}. {item.cloCode ? `${item.cloCode}: ` : ''}
                {item.text}
              </legend>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-2">
                {SCALE.map(([value, label]) => (
                  <label key={value} className="flex items-center gap-1.5 text-sm">
                    <input type="radio" name={`item_${i}`} value={value} required />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <label className="block text-sm">
            Comments or suggestions (optional)
            <textarea
              name="comment"
              rows={3}
              maxLength={2000}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </label>
          <button
            type="submit"
            className="rounded-md bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
          >
            Submit
          </button>
        </form>
      )}
    </div>
  );
}
