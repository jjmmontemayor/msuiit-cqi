'use server';

import { redirect } from 'next/navigation';
import { apiFetch, ApiError } from '@/lib/api';
import { apiMessage } from '@/lib/api-message';

// Role fields are named role:<programId>; blank means no access.
function rolesFrom(formData: FormData) {
  return [...formData.entries()]
    .filter(([key, value]) => key.startsWith('role:') && value)
    .map(([key, value]) => ({ programId: key.slice(5), role: String(value) }));
}

async function save(path: string, method: string, body: object) {
  try {
    await apiFetch(path, { method, body: JSON.stringify(body) });
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    redirect(`/users?error=${encodeURIComponent(apiMessage(err.message))}`);
  }
  redirect('/users?saved=1');
}

export async function createUser(formData: FormData) {
  await save('/users', 'POST', {
    email: String(formData.get('email') ?? ''),
    fullName: String(formData.get('fullName') ?? ''),
    ...(formData.get('password') ? { password: String(formData.get('password')) } : {}),
    isAdmin: formData.get('isAdmin') === 'on',
    roles: rolesFrom(formData),
  });
}

export async function updateUser(userId: string, formData: FormData) {
  const password = String(formData.get('password') ?? '');
  await save(`/users/${userId}`, 'PATCH', {
    fullName: String(formData.get('fullName') ?? ''),
    isAdmin: formData.get('isAdmin') === 'on',
    isActive: formData.get('isActive') === 'on',
    roles: rolesFrom(formData),
    ...(password ? { password } : {}),
  });
}
