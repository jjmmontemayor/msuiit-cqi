'use server';

import { revalidatePath } from 'next/cache';
import { apiFetch } from '@/lib/api';

function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? '').trim();
}

export async function createAcademicTerm(formData: FormData) {
  const schoolYearStart = Number(str(formData, 'schoolYearStart'));
  const schoolYearEnd = Number(str(formData, 'schoolYearEnd'));
  const semester = str(formData, 'semester');
  if (!schoolYearStart || !schoolYearEnd || !semester) return;

  await apiFetch('/academic-terms', {
    method: 'POST',
    body: JSON.stringify({ schoolYearStart, schoolYearEnd, semester }),
  });

  revalidatePath('/academic-terms');
}

export async function deleteAcademicTerm(termId: string) {
  await apiFetch(`/academic-terms/${termId}`, { method: 'DELETE' });
  revalidatePath('/academic-terms');
}

// The label is regenerated from the year and semester by the API.
export async function updateAcademicTerm(termId: string, formData: FormData) {
  const schoolYearStart = Number(str(formData, 'schoolYearStart'));
  const schoolYearEnd = Number(str(formData, 'schoolYearEnd'));
  const semester = str(formData, 'semester');
  if (!schoolYearStart || !schoolYearEnd || !semester) return;

  await apiFetch(`/academic-terms/${termId}`, {
    method: 'PATCH',
    body: JSON.stringify({ schoolYearStart, schoolYearEnd, semester, label: '' }),
  });

  revalidatePath('/academic-terms');
  // The term label shows on syllabi throughout the app.
  revalidatePath('/', 'layout');
  revalidatePath('/programs', 'layout');
}
