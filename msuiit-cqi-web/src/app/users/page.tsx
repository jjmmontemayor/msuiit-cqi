import { apiFetch, type Program } from '@/lib/api';
import { createUser, updateUser } from './actions';
import { ProgramAccess } from './program-access';

export const dynamic = 'force-dynamic';

const ROLES = [
  { value: 'PROGRAM_CHAIR', label: 'Program admin', can: 'Manages the program: outcomes, mappings, courses, batches and the program report.' },
  { value: 'FACULTY', label: 'Faculty', can: 'Syllabi, scores, course CQI reports and surveys.' },
  { value: 'STAFF', label: 'Staff', can: 'Student lists and score uploads; otherwise read-only.' },
  { value: 'VIEWER', label: 'Viewer', can: 'Read-only.' },
];

interface User {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  isAdmin: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  lastLoginMethod: string | null;
  programRoles: { programId: string; role: string }[];
}

const input =
  'mt-1 block w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900';
const button =
  'rounded-md bg-neutral-900 px-3 py-2 text-sm text-white dark:bg-neutral-100 dark:text-neutral-900';

function Access({ programs, user }: { programs: Program[]; user?: User }) {
  return (
    <fieldset className="space-y-2">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isAdmin" defaultChecked={user?.isAdmin} />
        Admin (everything, including accounts)
      </label>
      <ProgramAccess
        programs={programs}
        roles={ROLES.map((r) => ({ value: r.value, label: r.label }))}
        initial={user?.programRoles ?? []}
      />
    </fieldset>
  );
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  // Admin only: the API refuses anyone else.
  const users = await apiFetch<User[]>('/users');
  const programs = await apiFetch<Program[]>('/programs');
  const { error, saved } = await searchParams;

  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold">Users</h1>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-700">Saved.</p>}

      <div className="overflow-x-auto rounded-md border border-neutral-200 dark:border-neutral-800">
        <table className="min-w-full text-sm">
          <thead className="bg-neutral-100 text-left dark:bg-neutral-900">
            <tr>
              {['Name', 'Email', 'Access', 'Status', 'Last signed in'].map((h) => (
                <th key={h} className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-t border-neutral-200 align-top dark:border-neutral-800">
                <td className="px-3 py-2 font-medium">{user.fullName}</td>
                <td className="px-3 py-2">{user.email}</td>
                <td className="px-3 py-2">
                  {user.isAdmin && <div>Admin</div>}
                  {user.programRoles.map((r) => (
                    <div key={r.programId}>
                      {programs.find((p) => p.id === r.programId)?.code ?? '?'}:{' '}
                      {ROLES.find((x) => x.value === r.role)?.label ?? r.role}
                    </div>
                  ))}
                  {!user.isAdmin && user.programRoles.length === 0 && (
                    <span className="text-neutral-500">None</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  {user.isActive ? 'Active' : <span className="text-red-600">Disabled</span>}
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  {user.lastLoginAt ? (
                    <>
                      {new Date(user.lastLoginAt).toLocaleString('en-PH', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                      <div className="text-xs text-neutral-500">
                        {user.lastLoginMethod === 'google' ? 'Google' : 'Email and password'}
                      </div>
                    </>
                  ) : (
                    <span className="text-neutral-500">Never</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="space-y-1 text-sm text-neutral-600 dark:text-neutral-400">
        {ROLES.map((r) => (
          <div key={r.value}>
            <dt className="inline font-medium">{r.label}: </dt>
            <dd className="inline">{r.can}</dd>
          </div>
        ))}
      </dl>

      <details className="rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
        <summary className="cursor-pointer font-medium">Add a user</summary>
        <form action={createUser} className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-sm">
              Full name
              <input name="fullName" required autoComplete="off" className={input} />
            </label>
            <label className="block text-sm">
              Email
              <input name="email" type="email" required autoComplete="off" className={input} />
            </label>
            <label className="block text-sm">
              Temporary password (optional for Google sign-in)
              <input name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" className={input} />
            </label>
          </div>
          <Access programs={programs} />
          <button className={button}>Add user</button>
        </form>
      </details>

      <ul className="space-y-2">
        {users.map((user) => (
          <li key={user.id}>
            <details className="rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
              <summary className="cursor-pointer text-sm">
                <span className="font-medium">{user.fullName}</span>
                <span className="ml-2 text-neutral-500">{user.email}</span>
                {user.isAdmin && <span className="ml-2">· Admin</span>}
                {!user.isActive && <span className="ml-2 text-red-600">· Disabled</span>}
                <span className="mt-0.5 block text-xs text-neutral-500">
                  {user.lastLoginAt
                    ? `Last signed in ${new Date(user.lastLoginAt).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })} with ${user.lastLoginMethod === 'google' ? 'Google' : 'email and password'}`
                    : 'Has not signed in yet'}
                </span>
              </summary>
              <form action={updateUser.bind(null, user.id)} className="mt-3 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm">
                    Full name
                    <input name="fullName" required defaultValue={user.fullName} className={input} />
                  </label>
                  <label className="block text-sm">
                    New password (leave blank to keep)
                    <input name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" className={input} />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="isActive" defaultChecked={user.isActive} />
                  Account is active
                </label>
                <Access programs={programs} user={user} />
                <button className={button}>Save</button>
              </form>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
