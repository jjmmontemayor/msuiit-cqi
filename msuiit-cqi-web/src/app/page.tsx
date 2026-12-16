import { unstable_rethrow } from 'next/navigation';
import { apiFetch, type Program } from '@/lib/api';
import { ProgramList } from '@/components/program-list';
import { canManageAnywhere, getMe } from '@/lib/me';
import { createProgram } from './admin/actions';

// Fetches live data from the API on every request — not suitable for
// build-time static generation.
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const canAdd = canManageAnywhere(await getMe());
  let programs: Program[] = [];
  let error: string | null = null;

  try {
    programs = await apiFetch<Program[]>('/programs');
  } catch (e) {
    unstable_rethrow(e); // let the redirect to sign-in through
    const reason = e instanceof Error ? e.message : String(e);
    error = `Could not reach the API (${process.env.NEXT_PUBLIC_API_URL ?? 'NEXT_PUBLIC_API_URL not set'}): ${reason}`;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">MSU-IIT PACE</h1>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Program Assessment &amp; Continuous Evaluation
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {error}
        </div>
        )}

      <section>
        <h2 className="text-lg font-medium">Programs</h2>
        {canAdd && (
        <details className="mt-3 rounded-md border border-neutral-200 dark:border-neutral-800">
          <summary className="cursor-pointer select-none px-4 py-2.5 text-sm font-medium">
            + Add program
          </summary>
          <form
            action={createProgram}
            className="grid gap-3 border-t border-neutral-200 p-4 sm:grid-cols-2 dark:border-neutral-800"
          >
            <label className="text-sm">
              Code
              <input name="code" required maxLength={20} placeholder="BSCS" className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900" />
            </label>
            <label className="text-sm">
              Name
              <input name="name" required maxLength={255} placeholder="BS Computer Science" className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900" />
            </label>
            <label className="text-sm sm:col-span-2">
              Description
              <textarea name="description" rows={2} className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900" />
            </label>
            <div className="sm:col-span-2">
              <button className="rounded-md bg-neutral-900 px-3 py-2 text-sm text-white dark:bg-neutral-100 dark:text-neutral-900">
                Add program
              </button>
            </div>
          </form>
        </details>
        )}
        {programs.length === 0 && !error ? (
          <p className="mt-2 text-sm text-neutral-500">
            No programs to show yet.
          </p>
        ) : (
          <ProgramList programs={programs} />
        )}
      </section>
    </div>
  );
}
