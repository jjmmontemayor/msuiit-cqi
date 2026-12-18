'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { apiFetch, ApiError } from '@/lib/api';
import { apiMessage } from '@/lib/api-message';

export async function submitFeedback(formData: FormData) {
  const body = new FormData();
  for (const key of ['kind', 'title', 'description', 'pageUrl']) {
    body.append(key, String(formData.get(key) ?? ''));
  }
  for (const f of formData.getAll('files')) {
    if (f instanceof File && f.size > 0) body.append('files', f, f.name);
  }
  try {
    await apiFetch('/feedback', { method: 'POST', body });
  } catch (err) {
    if (err instanceof ApiError) {
      const msg =
        err.status === 413 || /too large|LIMIT_FILE_SIZE/i.test(err.message)
          ? 'A file is larger than 10 MB.'
          : apiMessage(err.message);
      redirect(`/feedback?error=${encodeURIComponent(msg)}`);
    }
    throw err;
  }
  revalidatePath('/feedback');
  redirect('/feedback?sent=1');
}

export async function updateFeedback(id: string, formData: FormData) {
  await apiFetch(`/feedback/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      status: String(formData.get('status') ?? ''),
      adminNote: String(formData.get('adminNote') ?? ''),
    }),
  });
  revalidatePath('/feedback');
}

export async function deleteFeedback(id: string) {
  await apiFetch(`/feedback/${id}`, { method: 'DELETE' });
  revalidatePath('/feedback');
}
