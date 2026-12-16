import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { TEMP_PASSWORD_COOKIE } from '@/lib/session';
import { TempPassword } from './temp-password';
import { apiFetch, ApiError } from '@/lib/api';
import { apiMessage } from '@/lib/api-message';
import { getMe } from '@/lib/me';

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

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const me = await getMe();
  if (!me) redirect('/login');
  const { error, saved } = await searchParams;
  const tempPassword = (await cookies()).get(TEMP_PASSWORD_COOKIE)?.value;
  const input =
    'mt-1 block w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900';

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-semibold">Your account</h1>
      <p className="text-sm text-neutral-500">{me.email}</p>
      {tempPassword && <TempPassword password={tempPassword} />}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-700">Password saved.</p>}
      <form action={changePassword} className="space-y-3">
        {me.passwordIsTemporary ? (
          <p className="text-sm text-neutral-500">
            You signed in with Google, so you have no password of your own yet.
            Set one to also sign in with your email and password.
          </p>
        ) : (
          <label className="block text-sm">
            Current password
            <input name="currentPassword" type="password" required autoComplete="current-password" className={input} />
          </label>
        )}
        <label className="block text-sm">
          New password (8 characters or more)
          <input name="newPassword" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={input} />
        </label>
        <button className="rounded-md bg-neutral-900 px-3 py-2 text-sm text-white dark:bg-neutral-100 dark:text-neutral-900">
          {me.passwordIsTemporary ? 'Set password' : 'Change password'}
        </button>
      </form>
    </div>
  );
}
