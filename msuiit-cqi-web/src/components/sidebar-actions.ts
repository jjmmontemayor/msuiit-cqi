'use server';

import { cookies } from 'next/headers';
import { ACTING_ROLE_COOKIE } from '@/lib/session';

export async function setActingRole(role: string) {
  (await cookies()).set(ACTING_ROLE_COOKIE, role, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 365 * 24 * 60 * 60,
  });
}
