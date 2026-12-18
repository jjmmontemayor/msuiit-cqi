import { apiFetch } from '@/lib/api';
import { getMe } from '@/lib/me';
import { deleteFeedback, submitFeedback, updateFeedback } from './actions';

export const dynamic = 'force-dynamic';

interface FeedbackFile {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
}
interface Report {
  id: string;
  kind: 'BUG' | 'FEATURE';
  title: string;
  description: string;
  pageUrl: string | null;
  userName: string;
  userEmail: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'WONT_FIX';
  adminNote: string | null;
  createdAt: string;
  files: FeedbackFile[];
}

const STATUS: Record<Report['status'], { label: string; cls: string }> = {
  OPEN: { label: 'Open', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200' },
  IN_PROGRESS: { label: 'In progress', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200' },
  DONE: { label: 'Done', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' },
  WONT_FIX: { label: "Won't do", cls: 'bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300' },
};

const input =
  'mt-1 block w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900';
const button =
  'rounded-md bg-neutral-900 px-3 py-2 text-sm text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300';

function size(n: number) {
  return n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

function Files({ files }: { files: FeedbackFile[] }) {
  if (files.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-2 text-xs">
      {files.map((f) => (
        <li key={f.id}>
          <a
            href={`/feedback/files/${f.id}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-neutral-300 px-2 py-1 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
          >
            {f.fileName} <span className="text-neutral-500">({size(f.size)})</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Card({ r, admin }: { r: Report; admin: boolean }) {
  return (
    <li className="rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs font-medium dark:bg-neutral-800">
          {r.kind === 'BUG' ? 'Bug' : 'Feature'}
        </span>
        <h3 className="font-medium">{r.title}</h3>
        <span className={`ml-auto rounded-full px-2 py-0.5 text-xs ${STATUS[r.status].cls}`}>
          {STATUS[r.status].label}
        </span>
      </div>
      <p className="mt-1 text-xs text-neutral-500">
        {admin && <>{r.userName} ({r.userEmail}) · </>}
        {new Date(r.createdAt).toLocaleString()}
        {r.pageUrl && <> · {r.pageUrl}</>}
      </p>
      <p className="mt-2 whitespace-pre-wrap text-sm">{r.description}</p>
      <Files files={r.files} />
      {!admin && r.adminNote && (
        <p className="mt-3 rounded-md bg-neutral-50 p-2 text-sm dark:bg-neutral-900">
          <span className="font-medium">Reply:</span> {r.adminNote}
        </p>
      )}
      {admin && (
        <form action={updateFeedback.bind(null, r.id)} className="mt-3 flex flex-wrap items-end gap-2">
          <select name="status" defaultValue={r.status} className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900">
            {Object.entries(STATUS).map(([v, s]) => (
              <option key={v} value={v}>{s.label}</option>
            ))}
          </select>
          <input
            name="adminNote"
            defaultValue={r.adminNote ?? ''}
            placeholder="Reply or note (shown to the reporter)"
            className="min-w-60 flex-1 rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
          <button className={button}>Save</button>
          <button formAction={deleteFeedback.bind(null, r.id)} className="rounded-md border border-red-300 px-3 py-2 text-sm text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40">
            Delete
          </button>
        </form>
      )}
    </li>
  );
}

export default async function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string; tab?: string }>;
}) {
  const { error, sent, tab } = await searchParams;
  const me = await getMe();
  const showAll = !!me?.isAdmin && tab === 'all';
  const reports = await apiFetch<Report[]>(showAll ? '/feedback' : '/feedback/mine');

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Report an issue or request a feature</h1>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Tell us what went wrong or what would help. Screenshots and sample files
          (for example a syllabus PDF that was not parsed correctly) make it much easier to fix.
        </p>
      </div>

      {sent && (
        <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          Thank you, your report was sent.
        </p>
      )}
      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      <form action={submitFeedback} className="space-y-4 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
        <fieldset className="flex gap-6 text-sm">
          <legend className="sr-only">Type</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="kind" value="BUG" defaultChecked /> Bug / something is wrong
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="kind" value="FEATURE" /> Feature request
          </label>
        </fieldset>
        <label className="block text-sm">
          Title
          <input name="title" required maxLength={200} placeholder="Short summary" className={input} />
        </label>
        <label className="block text-sm">
          Details
          <textarea
            name="description"
            required
            rows={6}
            placeholder="What did you do, what did you expect, and what happened instead?"
            className={input}
          />
        </label>
        <label className="block text-sm">
          Page or program (optional)
          <input name="pageUrl" maxLength={500} placeholder="e.g. BSCS > CCC101 > Syllabus" className={input} />
        </label>
        <label className="block text-sm">
          Screenshots or sample files (optional, up to 5 files, 10 MB each)
          <input
            name="files"
            type="file"
            multiple
            className="mt-1 block w-full text-sm file:mr-3 file:rounded-md file:border file:border-neutral-300 file:bg-neutral-50 file:px-3 file:py-1.5 file:text-sm dark:file:border-neutral-700 dark:file:bg-neutral-900"
          />
        </label>
        <button className={button}>Send report</button>
      </form>

      <section>
        <div className="mb-3 flex items-center gap-4">
          <h2 className="text-lg font-semibold">{showAll ? 'All reports' : 'Your reports'}</h2>
          {me?.isAdmin && (
            <a
              href={showAll ? '/feedback' : '/feedback?tab=all'}
              className="text-sm text-neutral-600 underline hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
            >
              {showAll ? 'Show only mine' : 'Show all reports (admin)'}
            </a>
          )}
        </div>
        {reports.length === 0 ? (
          <p className="text-sm text-neutral-500">Nothing here yet.</p>
        ) : (
          <ul className="space-y-3">
            {reports.map((r) => (
              <Card key={r.id} r={r} admin={showAll} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
