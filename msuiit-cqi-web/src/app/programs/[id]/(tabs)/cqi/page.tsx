import Link from 'next/link';
import { canChairProgram, getMe } from '@/lib/me';
import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import {
  apiFetch,
  ApiError,
  type Program,
  type ProgramCqiReport,
} from '@/lib/api';
import { ReportSections } from './report-sections';

export const dynamic = 'force-dynamic';

const field =
  'mt-1 block w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900';

async function getProgram(id: string): Promise<Program> {
  try {
    return await apiFetch<Program>(`/programs/${id}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

export default async function ProgramCqiPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    startYear?: string;
    endYear?: string;
    error?: string;
    saved?: string;
  }>;
}) {
  const { id } = await params;
  const { startYear, endYear, error, saved } = await searchParams;
  const program = await getProgram(id);
  const canEdit = canChairProgram(await getMe(), program.id);
  const query = new URLSearchParams();
  if (startYear) query.set('startYear', startYear);
  if (endYear) query.set('endYear', endYear);
  const report = await apiFetch<ProgramCqiReport>(
    `/programs/${program.id}/cqi?${query}`,
  );

  async function save(formData: FormData) {
    'use server';
    const start = Number(formData.get('startYear'));
    const end = Number(formData.get('endYear'));
    const path = `/programs/${program.code}/cqi`;
    if (end <= start) redirect(`${path}?error=period`);
    await apiFetch(`/programs/${program.id}/cqi`, {
      method: 'PUT',
      body: JSON.stringify({
        startYear: start,
        endYear: end,
        cycle: String(formData.get('cycle')),
      }),
    });
    revalidatePath(path);
    redirect(`${path}?startYear=${start}&endYear=${end}`);
  }

  const info = [
    ['Program name', report.programName],
    ['Department', report.department ?? 'Not set'],
    ['College', report.college ?? 'Not set'],
    [
      'Population',
      report.population === null
        ? 'Set the assessment period'
        : `${report.population} student${report.population === 1 ? '' : 's'} assessed`,
    ],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-medium">1. Program information</h2>
        <p className="mt-1 text-sm text-neutral-500">
          {canEdit && 'Save the assessment period to fill in the rest of the report. '}2023 to
          2025 covers A.Y. 2023&ndash;2024 and 2024&ndash;2025. Population counts
          students in a batch who have scores in the period. The{' '}
          {canEdit ? (
            <Link
              href={`/admin/programs/${program.id}/settings/details`}
              className="underline"
            >
              department is set in program settings
            </Link>
          ) : (
            'department is set in program settings'
          )}
          .
        </p>
      </div>

      <dl className="grid gap-4 rounded-md border border-neutral-200 p-4 text-sm sm:grid-cols-2 dark:border-neutral-800">
        {info.map(([label, value]) => (
          <div key={label}>
            <dt className="text-neutral-500">{label}</dt>
            <dd className="mt-0.5">{value}</dd>
          </div>
        ))}
      </dl>

      {canEdit && (
      <form
        key={`${report.startYear}-${report.endYear}-${report.cycle}`}
        action={save}
        className="flex flex-wrap items-end gap-3"
      >
        {(
          [
            ['startYear', 'Assessment period from', report.startYear],
            ['endYear', 'to', report.endYear],
          ] as const
        ).map(([name, label, value]) => (
          <label key={name} className="text-sm">
            {label}
            <input
              name={name}
              type="number"
              min={1900}
              max={2200}
              required
              defaultValue={value ?? ''}
              className="mt-1 block w-32 rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </label>
        ))}
        <label className="text-sm">
          CQI cycle
          <select name="cycle" defaultValue={report.cycle} className={field}>
            <option value="FIRST">First cycle</option>
            <option value="SECOND">Second cycle</option>
            <option value="CONTINUOUS">Continuous cycle</option>
          </select>
        </label>
        <button
          type="submit"
          className="rounded-md bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
        >
          Save
        </button>
      </form>
      )}
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">
          The assessment period must end after it starts.
        </p>
      )}

      {report.saved.length > 1 && (
        <p className="text-sm text-neutral-500">
          Saved periods:{' '}
          {report.saved.map((s) => (
            <Link
              key={`${s.startYear}-${s.endYear}`}
              href={`/programs/${program.code}/cqi?startYear=${s.startYear}&endYear=${s.endYear}`}
              className="mr-3 underline"
            >
              {s.startYear}&ndash;{s.endYear}
            </Link>
          ))}
        </p>
      )}

      {report.isSaved && (
        <ReportSections program={program} report={report} saved={!!saved} canEdit={canEdit} />
      )}
    </div>
  );
}
