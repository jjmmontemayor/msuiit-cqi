'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { API_URL } from '@/lib/api';
import { SESSION_COOKIE, TEMP_PASSWORD_COOKIE } from '@/lib/session';

export async function signIn(formData: FormData) {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: String(formData.get('email') ?? ''),
        password: String(formData.get('password') ?? ''),
      }),
    });
  } catch {
    redirect('/login?error=down');
  }
  if (res.status === 429) redirect('/login?error=locked');
  if (res.status >= 500) redirect('/login?error=down');
  if (!res.ok) redirect('/login?error=wrong');

  const { accessToken } = (await res.json()) as { accessToken: string };
  (await cookies()).set(SESSION_COOKIE, accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 8 * 60 * 60, // matches the token's lifetime
  });
  redirect('/');
}

export async function googleSignIn(credential: string) {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/auth/google`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential }),
    });
  } catch {
    redirect('/login?error=down');
  }
  if (res.status >= 500) redirect('/login?error=down');
  if (!res.ok) redirect('/login?error=google');

  const { accessToken, temporaryPassword } = (await res.json()) as {
    accessToken: string;
    temporaryPassword?: string;
  };
  const jar = await cookies();
  jar.set(SESSION_COOKIE, accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 8 * 60 * 60,
  });
  if (temporaryPassword) {
    // A new account: show the temporary password once on the account page.
    jar.set(TEMP_PASSWORD_COOKIE, temporaryPassword, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/account',
      maxAge: 10 * 60,
    });
    redirect('/account');
  }
  redirect('/');
}

export async function signOut() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect('/');
}
