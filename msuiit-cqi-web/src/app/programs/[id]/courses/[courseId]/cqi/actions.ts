'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { apiFetch } from '@/lib/api';

export async function saveCourseCqi(
  programId: string,
  courseId: string,
  offeringId: string,
  formData: FormData,
) {
  const str = (key: string) => String(formData.get(key) ?? '').trim();
  const all = (key: string) => formData.getAll(key).map(String);

  const issues = all('issue');
  const actionsTaken = all('actionTaken');
  const suggestions = all('suggestion');
  const outcomes = all('outcomes');

  await apiFetch(`/course-offerings/${offeringId}/cqi`, {
    method: 'PUT',
    body: JSON.stringify({
      cycle: str('cycle'),
      culminatingOutcome: str('culminatingOutcome'),
      successFactors: str('successFactors'),
      expectationsMet: str('expectationsMet'),
      adjustments: str('adjustments'),
      resources: str('resources'),
      previousResults: str('previousResults'),
      preparedBy: str('preparedBy'),
      endorsedBy: str('endorsedBy'),
      approvedBy: str('approvedBy'),
      benchmarks: all('cloId').map((cloId) => ({
        cloId,
        benchmarkScore: Number(str(`benchmark_${cloId}`)),
        targetPercentage: Number(str(`target_${cloId}`)),
      })),
      actions: issues.map((issue, i) => ({
        issue,
        actionTaken: actionsTaken[i],
        suggestion: suggestions[i],
        outcomes: outcomes[i],
      })),
    }),
  });

  const path = `/programs/${programId}/courses/${courseId}/cqi`;
  revalidatePath(path);
  redirect(`${path}?offeringId=${offeringId}&edit=1&saved=1`);
}
