'use server';

import { cookies } from 'next/headers';
import { TEMP_PASSWORD_COOKIE } from '@/lib/session';

export async function dismissTempPassword() {
  (await cookies()).delete({ name: TEMP_PASSWORD_COOKIE, path: '/account' });
}
