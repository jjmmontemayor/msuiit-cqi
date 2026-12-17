import { redirect } from 'next/navigation';
import { apiFetch, ApiError } from '@/lib/api';
import { apiMessage } from '@/lib/api-message';
import { getMe } from '@/lib/me';
import { ProfileFields } from './profile-fields';

interface Profile {
  fullName: string;
  email: string;
  collegeId: string | null;
  departmentId: string | null;
  colleges: { id: string; code: string; name: string }[];
  departments: { id: string; code: string; name: string; collegeId: string }[];
  // Only while it is still the password generated at the first Google sign-in.
  generatedPassword: string | null;
}

async function changePassword(formData: FormData) {
  'use server';
  try {
    await apiFetch('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword: String(formData.get('currentPassword') ?? '') || undefined,
        newPassword: String(formData.get('newPassword') ?? ''),
      }),
    });
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    redirect(`/account?error=${encodeURIComponent(apiMessage(err.message))}`);
  }
  redirect('/account?saved=1');
}

async function saveProfile(formData: FormData) {
  'use server';
  await apiFetch('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify({
      collegeId: String(formData.get('collegeId') ?? ''),
      departmentId: String(formData.get('departmentId') ?? ''),
    }),
  });
  redirect('/account');
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const me = await getMe();
  if (!me) redirect('/login');
  const { error, saved } = await searchParams;
  const profile = await apiFetch<Profile>('/auth/profile');
  const input =
    'mt-1 block w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900';
  const button =
    'rounded-md bg-neutral-900 px-3 py-2 text-sm text-white dark:bg-neutral-100 dark:text-neutral-900';

  return (
    <div className="mx-auto max-w-sm space-y-8">
      <h1 className="text-2xl font-semibold">Your profile</h1>

      <section className="space-y-3">
        <dl className="space-y-2 text-sm">
          <div>
            <dt className="text-neutral-500">Name</dt>
            <dd className="font-medium">{profile.fullName}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">Email</dt>
            <dd className="font-medium">{profile.email}</dd>
          </div>
        </dl>
        <form action={saveProfile} className="space-y-3">
          <ProfileFields
            colleges={profile.colleges}
            departments={profile.departments}
            collegeId={profile.collegeId}
            departmentId={profile.departmentId}
            className={input}
          />
          <button className={button}>Save</button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Password</h2>
        {profile.generatedPassword && (
          <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <p>
              A password was generated for your account. Use it with your email
              to sign in without Google, or change it below at any time.
            </p>
            <code className="block select-all rounded bg-white px-2 py-1 text-base dark:bg-neutral-900">
              {profile.generatedPassword}
            </code>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {saved && <p className="text-sm text-green-700">Password saved.</p>}
        <form action={changePassword} className="space-y-3">
          {!me.passwordIsTemporary && (
            <label className="block text-sm">
              Current password
              <input name="currentPassword" type="password" required autoComplete="current-password" className={input} />
            </label>
          )}
          <label className="block text-sm">
            New password (8 characters or more)
            <input name="newPassword" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={input} />
          </label>
          <button className={button}>Change password</button>
        </form>
      </section>
    </div>
  );
}
