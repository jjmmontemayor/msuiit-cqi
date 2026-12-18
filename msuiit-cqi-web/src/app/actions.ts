'use server';

import { ASSESSMENT_TYPES } from '@/app/programs/[id]/courses/[courseId]/learning-plan/presets';
import { renumberedWeeks, weekLabel } from '@/lib/weeks';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { apiFetch, ApiError, type AttainmentUploadResult, type Clo, type MappingLevel } from '@/lib/api';

function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? '').trim();
}

function optInt(formData: FormData, key: string): number | undefined {
  const raw = formData.get(key);
  if (raw == null || raw === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

// The API's error responses are Nest's default JSON body
// (`{"statusCode":409,"message":"...","error":"Conflict"}`); pull out just
// the message for a readable banner, falling back to the raw text.
function mappingLevelErrorMessage(err: ApiError): string {
  try {
    const parsed = JSON.parse(err.message);
    return typeof parsed.message === 'string' ? parsed.message : err.message;
  } catch {
    return err.message;
  }
}

// Admin only (enforced by the API). The admin must type the program code to confirm.
export async function deleteProgram(programId: string, programCode: string, formData: FormData) {
  const back = `/programs/${programId}/setup/details`;
  if (str(formData, "confirm").toUpperCase() !== programCode.toUpperCase()) {
    redirect(`${back}?mappingLevelError=${encodeURIComponent("Type the program code exactly to confirm removal.")}`);
  }
  try {
    await apiFetch(`/programs/${programId}`, { method: "DELETE" });
  } catch (err) {
    if (err instanceof ApiError) {
      redirect(`${back}?mappingLevelError=${encodeURIComponent(mappingLevelErrorMessage(err))}`);
    }
    throw err;
  }
  revalidatePath("/", "layout");
  redirect("/");
}

export async function updateMappingLevelWeights(programId: string, formData: FormData) {
  const levels = await apiFetch<MappingLevel[]>(`/mapping-levels?programId=${programId}`);
  try {
    await Promise.all(
      levels.map((level) => {
        const code = str(formData, `code_${level.id}`);
        const weight = optInt(formData, `weight_${level.id}`);
        const displayCode = str(formData, `displayCode_${level.id}`);
        const label = str(formData, `label_${level.id}`);
        const data: Record<string, unknown> = {};
        if (code && code !== level.code) data.code = code;
        if (weight != null) data.weight = weight;
        if (displayCode) data.displayCode = displayCode;
        if (label) data.label = label;
        if (Object.keys(data).length === 0) return Promise.resolve();
        return apiFetch(`/mapping-levels/${level.id}`, {
          method: 'PATCH',
          body: JSON.stringify(data),
        });
      }),
    );
  } catch (err) {
    if (err instanceof ApiError) {
      redirect(
        `/programs/${programId}/setup/details?mappingLevelError=${encodeURIComponent(mappingLevelErrorMessage(err))}`,
      );
    }
    throw err;
  }

  revalidatePath(`/programs/${programId}`, 'layout');
}

export async function createMappingLevel(programId: string, formData: FormData) {
  const code = str(formData, 'code');
  const label = str(formData, 'label');
  const weight = optInt(formData, 'weight');
  if (!code || !label || weight == null) return;

  try {
    await apiFetch('/mapping-levels', {
      method: 'POST',
      body: JSON.stringify({
        programId,
        code,
        displayCode: str(formData, 'displayCode') || undefined,
        label,
        weight,
      }),
    });
  } catch (err) {
    if (err instanceof ApiError) {
      redirect(
        `/programs/${programId}/setup/details?mappingLevelError=${encodeURIComponent(mappingLevelErrorMessage(err))}`,
      );
    }
    throw err;
  }

  revalidatePath(`/programs/${programId}`, 'layout');
}

export async function deleteMappingLevel(programId: string, levelId: string) {
  try {
    await apiFetch(`/mapping-levels/${levelId}`, { method: 'DELETE' });
  } catch (err) {
    if (err instanceof ApiError) {
      redirect(
        `/programs/${programId}/setup/details?mappingLevelError=${encodeURIComponent(mappingLevelErrorMessage(err))}`,
      );
    }
    throw err;
  }

  revalidatePath(`/programs/${programId}`, 'layout');
}

export async function updateAttainmentBenchmark(programId: string, formData: FormData) {
  const percentage = optInt(formData, 'percentage');
  if (percentage == null) return;

  await apiFetch(`/attainment-benchmark?programId=${programId}`, {
    method: 'PATCH',
    body: JSON.stringify({ percentage }),
  });

  revalidatePath(`/programs/${programId}`, 'layout');
}

export async function createProgram(formData: FormData) {
  const code = str(formData, 'code');
  const name = str(formData, 'name');
  const description = str(formData, 'description');

  const program = await apiFetch<{ id: string }>('/programs', {
    method: 'POST',
    body: JSON.stringify({
      code,
      name,
      description: description || undefined,
    }),
  });

  revalidatePath('/dashboard');
  revalidatePath('/');
  redirect(`/programs/${program.id}/setup/details`);
}

export async function createCollege(formData: FormData) {
  const code = str(formData, 'code');
  const name = str(formData, 'name');
  if (!code || !name) return;
  await apiFetch('/colleges', { method: 'POST', body: JSON.stringify({ code, name }) });
  revalidatePath('/dashboard');
}

export async function deleteCollege(collegeId: string) {
  await apiFetch(`/colleges/${collegeId}`, { method: 'DELETE' });
  revalidatePath('/dashboard');
}

// College, year established and revision cycle for one program (admin home table).
export async function updateProgramPlacement(programId: string, formData: FormData) {
  await apiFetch(`/programs/${programId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      collegeId: str(formData, 'collegeId') || null,
      yearEstablished: optInt(formData, 'yearEstablished') ?? null,
      revisionCycleYears: optInt(formData, 'revisionCycleYears') ?? undefined,
    }),
  });
  revalidatePath('/dashboard');
}

export async function updateProgramIdentity(programId: string, formData: FormData) {
  const code = str(formData, 'code');
  const name = str(formData, 'name');
  if (!code || !name) return;

  await apiFetch(`/programs/${programId}`, {
    method: 'PATCH',
    body: JSON.stringify({ code, name, department: str(formData, 'department') || null }),
  });

  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath('/dashboard');
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath('/');
}

export async function createCohort(programId: string, formData: FormData) {
  const startYear = optInt(formData, 'startYear');
  const endYear = optInt(formData, 'endYear');
  // The code is generated from the years (e.g. "2022-2026").
  const code = str(formData, 'code') || `${startYear}-${endYear}`;
  const description = str(formData, 'description');

  const cohort = await apiFetch<{ id: string }>('/cohorts', {
    method: 'POST',
    body: JSON.stringify({
      programId,
      code,
      startYear,
      endYear,
      description: description || undefined,
    }),
  });

  // Optional student list (Excel / CSV) to initialize the cohort's students.
  const file = formData.get('studentList');
  let importQuery = '';
  if (file instanceof File && file.size > 0) {
    const apiForm = new FormData();
    apiForm.set('file', file);
    try {
      const r = await apiFetch<{
        created: number;
        assignedExisting: number;
        alreadyInCohort: number;
        skippedOtherCohort: string[];
        skippedOtherProgram: string[];
        invalidRows: number;
      }>(`/cohorts/${cohort.id}/students/upload`, {
        method: 'POST',
        body: apiForm,
      });
      const skipped = r.skippedOtherCohort.length + r.skippedOtherProgram.length;
      importQuery = `?cohort=${encodeURIComponent(code)}&created=${r.created}&assigned=${r.assignedExisting}&existing=${r.alreadyInCohort}&skipped=${skipped}&invalid=${r.invalidRows}`;
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Upload failed.';
      importQuery = `?cohort=${encodeURIComponent(code)}&importError=${encodeURIComponent(message)}`;
    }
  }

  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
  revalidatePath(`/programs/${programId}/students`);
  if (importQuery) redirect(`/programs/${programId}/setup/cohorts${importQuery}`);
}

export async function updateCohort(
  programId: string,
  cohortId: string,
  formData: FormData,
) {
  const code = str(formData, 'code');
  const description = str(formData, 'description');

  await apiFetch(`/cohorts/${cohortId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      code: code || undefined,
      startYear: optInt(formData, 'startYear'),
      endYear: optInt(formData, 'endYear'),
      description: description || undefined,
    }),
  });

  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

export async function assignCohortVersion(
  programId: string,
  cohortId: string,
  formData: FormData,
) {
  const curriculumVersionId = str(formData, 'curriculumVersionId');

  await apiFetch(`/cohorts/${cohortId}`, {
    method: 'PATCH',
    body: JSON.stringify({ curriculumVersionId: curriculumVersionId || null }),
  });

  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

export async function createCurriculumVersion(programId: string, formData: FormData) {
  const code = str(formData, 'code');
  const description = str(formData, 'description');
  if (!code) return;

  await apiFetch('/curriculum-versions', {
    method: 'POST',
    body: JSON.stringify({
      programId,
      code,
      description: description || undefined,
      effectiveYear: optInt(formData, 'effectiveYear'),
    }),
  });

  revalidatePath('/dashboard');
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}/courses`);
  revalidatePath(`/programs/${programId}/mappings`);
  revalidatePath(`/programs/${programId}/clo-pi-mapping`);
}

export async function deleteCurriculumVersion(programId: string, versionId: string) {
  await apiFetch(`/curriculum-versions/${versionId}`, { method: 'DELETE' });
  revalidatePath(`/programs/${programId}`, 'layout');
}

export async function deleteCohort(programId: string, cohortId: string) {
  await apiFetch(`/cohorts/${cohortId}`, { method: 'DELETE' });
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

export async function addCohortAdviser(
  programId: string,
  cohortId: string,
  formData: FormData,
) {
  // "faculty:<id>" is a faculty record; "user:<email>|<name>" is a registered
  // account, which gets a faculty record in this program first.
  const person = str(formData, 'person');
  let facultyId = '';
  if (person.startsWith('faculty:')) {
    facultyId = person.slice('faculty:'.length);
  } else if (person.startsWith('user:')) {
    const [email, ...rest] = person.slice('user:'.length).split('|');
    const name = rest.join('|').trim();
    const existing = await apiFetch<{ id: string; email: string | null }[]>(
      `/faculty?programId=${programId}`,
    );
    const match = existing.find(
      (f) => f.email && f.email.toLowerCase() === email.toLowerCase(),
    );
    facultyId =
      match?.id ??
      (
        await apiFetch<{ id: string }>('/faculty', {
          method: 'POST',
          body: JSON.stringify({ programId, name: name || email, email }),
        })
      ).id;
  }
  if (!facultyId) return;

  await apiFetch('/cohort-advisers', {
    method: 'POST',
    body: JSON.stringify({ cohortId, facultyId }),
  });

  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}/clo-attainments`);
}

export async function removeCohortAdviser(programId: string, cohortAdviserId: string) {
  await apiFetch(`/cohort-advisers/${cohortAdviserId}`, { method: 'DELETE' });
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}/clo-attainments`);
}

export async function createPlo(programId: string, formData: FormData) {
  const description = str(formData, 'description');
  if (!description) return;

  // The API appends the PLO and generates its code (PLO01, PLO02, ...).
  const plo = await apiFetch<{ id: string }>('/plos', {
    method: 'POST',
    body: JSON.stringify({ programId, description }),
  });

  const piLines = str(formData, 'performanceIndicators')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  // One at a time so they keep the order they were typed in.
  for (const piDescription of piLines) {
    await apiFetch('/performance-indicators', {
      method: 'POST',
      body: JSON.stringify({ ploId: plo.id, description: piDescription }),
    });
  }

  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

export async function deletePlo(programId: string, ploId: string) {
  await apiFetch(`/plos/${ploId}`, { method: 'DELETE' });
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

// Only the description is edited; the code follows the list position.
export async function updatePlo(programId: string, ploId: string, formData: FormData) {
  const description = str(formData, 'description');
  if (!description) return;

  await apiFetch(`/plos/${ploId}`, {
    method: 'PATCH',
    body: JSON.stringify({ description }),
  });

  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

// ids: every PLO of the program in the new order; the API renumbers them.
export async function reorderPlos(programId: string, ids: string[]) {
  await apiFetch('/plos/reorder', {
    method: 'POST',
    body: JSON.stringify({ programId, ids }),
  });
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

// ids: every performance indicator of the PLO in the new order.
export async function reorderPerformanceIndicators(
  programId: string,
  ploId: string,
  ids: string[],
) {
  await apiFetch('/performance-indicators/reorder', {
    method: 'POST',
    body: JSON.stringify({ ploId, ids }),
  });
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

export async function createPerformanceIndicator(
  programId: string,
  ploId: string,
  formData: FormData,
) {
  const description = str(formData, 'description');
  if (!description) return;

  // The API appends it and generates the code (PI1, PI2, ...).
  await apiFetch('/performance-indicators', {
    method: 'POST',
    body: JSON.stringify({
      ploId,
      description,
      assessment: str(formData, 'assessment') || undefined,
    }),
  });

  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

export async function updatePerformanceIndicator(
  programId: string,
  piId: string,
  formData: FormData,
) {
  const description = str(formData, 'description');
  if (!description) return;

  await apiFetch(`/performance-indicators/${piId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      description,
      assessment: str(formData, 'assessment') || null,
    }),
  });

  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

export async function deletePerformanceIndicator(programId: string, piId: string) {
  await apiFetch(`/performance-indicators/${piId}`, { method: 'DELETE' });
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

// Adds a course to a program: links the existing course when the form carries
// its id (the code matched one in the catalog), otherwise creates it first.
export async function addCourseToProgram(programId: string, formData: FormData) {
  let courseId = str(formData, 'courseId');
  if (!courseId) {
    const description = str(formData, 'description');
    const course = await apiFetch<{ id: string }>('/courses', {
      method: 'POST',
      body: JSON.stringify({
        code: str(formData, 'code'),
        title: str(formData, 'title'),
        description: description || undefined,
        credits: optInt(formData, 'credits'),
        weeks: optInt(formData, 'weeks'),
        prerequisites: str(formData, 'prerequisites') || undefined,
        prerequisiteRemarks: str(formData, 'prerequisiteRemarks') || undefined,
      }),
    });
    courseId = course.id;
  }

  await apiFetch('/curriculum-courses', {
    method: 'POST',
    body: JSON.stringify({
      programId,
      courseId,
      yearLevel: optInt(formData, 'yearLevel'),
      term: str(formData, 'term') || undefined,
      electiveGroup: str(formData, 'electiveGroup') || undefined,
      category: str(formData, 'category') || undefined,
    }),
  });

  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

// Deletes a course from the program (and from the catalog when no other
// program uses it). The API refuses when it has a syllabus or locked CLOs; that
// message is shown on the Courses page.
export async function deleteCourseFromProgram(
  programId: string,
  curriculumCourseId: string,
) {
  try {
    await apiFetch(`/curriculum-courses/${curriculumCourseId}`, {
      method: 'DELETE',
    });
  } catch (err) {
    if (err instanceof ApiError) {
      redirect(
        `/programs/${programId}/courses?courseError=${encodeURIComponent(mappingLevelErrorMessage(err))}`,
      );
    }
    throw err;
  }
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
  // Reload the plain page so an earlier error message is cleared.
  redirect(`/programs/${programId}/courses`);
}

export async function unlinkCourse(programId: string, curriculumCourseId: string) {
  await apiFetch(`/curriculum-courses/${curriculumCourseId}`, {
    method: 'DELETE',
  });
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

export async function setCourseCategory(
  programId: string,
  curriculumCourseId: string,
  formData: FormData,
) {
  const category = str(formData, 'category');
  await apiFetch(`/curriculum-courses/${curriculumCourseId}`, {
    method: 'PATCH',
    body: JSON.stringify({ category: category || null }),
  });
  revalidatePath(`/programs/${programId}`, 'layout');
}

export async function setCourseSchedule(
  programId: string,
  curriculumCourseId: string,
  formData: FormData,
) {
  await apiFetch(`/curriculum-courses/${curriculumCourseId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      yearLevel: optInt(formData, 'yearLevel') ?? null,
      term: str(formData, 'term') || null,
    }),
  });
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

export async function moveCourse(
  programId: string,
  curriculumCourseId: string,
  yearLevel: number | null,
  term: string | null,
) {
  await apiFetch(`/curriculum-courses/${curriculumCourseId}`, {
    method: 'PATCH',
    body: JSON.stringify({ yearLevel, term }),
  });
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
}

function revalidateLearningPlan(programId: string, courseId: string) {
  revalidatePath(`/programs/${programId}/courses/${courseId}/learning-plan`);
}

// "A.Y. and semester" is picked as two dropdowns and stored as one text,
// e.g. "2025 - 2026, First Semester" (the same shape as the default).
function composeSyllabusTerm(formData: FormData): string | null {
  const ay = str(formData, 'syllabusAy');
  const semester = str(formData, 'syllabusSemester');
  if (!ay && !semester) return null;
  return [ay, semester].filter(Boolean).join(', ');
}

export async function updateOfferingSyllabusDetails(
  programId: string,
  courseId: string,
  offeringId: string,
  formData: FormData,
) {
  // Course code, title, credits, description and prerequisites are not set
  // here: the syllabus always takes them from the course record.
  await apiFetch(`/course-offerings/${offeringId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      modality: str(formData, 'modality') || null,
      population: optInt(formData, 'population') ?? null,
      courseworkWeight: optInt(formData, 'courseworkWeight') ?? 30,
      classroomPolicies: str(formData, 'classroomPolicies') || null,
      syllabusTerm: composeSyllabusTerm(formData),
      blueprintNote: str(formData, 'blueprintNote') || null,
      gradingNote: str(formData, 'gradingNote') || null,
    }),
  });
  revalidateLearningPlan(programId, courseId);
}

export async function updateOfferingSignatories(
  programId: string,
  courseId: string,
  offeringId: string,
  formData: FormData,
) {
  await apiFetch(`/course-offerings/${offeringId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      preparedBy: str(formData, 'preparedBy') || null,
      reviewedBy: str(formData, 'reviewedBy') || null,
      approvedBy: str(formData, 'approvedBy') || null,
    }),
  });
  revalidateLearningPlan(programId, courseId);
}

// References are stored one per line.
export async function saveOfferingReferences(
  programId: string,
  courseId: string,
  offeringId: string,
  references: string[],
) {
  const cleaned = references.map((r) => r.trim()).filter(Boolean);
  await apiFetch(`/course-offerings/${offeringId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      references: cleaned.length > 0 ? cleaned.join(String.fromCharCode(10)) : null,
    }),
  });
  revalidateLearningPlan(programId, courseId);
}

export async function saveOfferingClo(
  programId: string,
  courseId: string,
  offeringId: string,
  cloId: string,
  formData: FormData,
) {
  await apiFetch(`/course-offerings/${offeringId}/clos/${cloId}`, {
    method: 'PUT',
    body: JSON.stringify({
      weight: optInt(formData, 'weight') ?? 0,
      taxonomy: str(formData, 'taxonomy') || null,
      evidenceReference: str(formData, 'evidenceReference') || null,
      description: str(formData, 'description') || null,
    }),
  });
  revalidateLearningPlan(programId, courseId);
}

// value: '__default' uses the program mapping, '' leaves the cell blank, anything
// else is a mapping level display code.
export async function setOfferingAlignment(
  programId: string,
  courseId: string,
  offeringId: string,
  formData: FormData,
) {
  const value = String(formData.get('value') ?? '__default');
  await apiFetch(`/course-offerings/${offeringId}/alignment`, {
    method: 'PUT',
    body: JSON.stringify({
      cloId: str(formData, 'cloId'),
      ploId: str(formData, 'ploId'),
      levelCode: value === '__default' ? null : value,
    }),
  });
  revalidateLearningPlan(programId, courseId);
}

export async function saveGradeScale(
  programId: string,
  courseId: string,
  offeringId: string,
  formData: FormData,
) {
  const mins = formData.getAll('min').map(String);
  const maxes = formData.getAll('max').map(String);
  const grades = formData.getAll('grade').map(String);
  const gradeScale = mins
    .map((m, i) => ({
      min: Number(m),
      max: (maxes[i] ?? '').trim(),
      grade: (grades[i] ?? '').trim(),
      filled: m.trim() !== '' && (grades[i] ?? '').trim() !== '',
    }))
    .filter((b) => b.filled && Number.isFinite(b.min))
    .map(({ min, max, grade }) => ({ min, max, grade }));
  if (gradeScale.length === 0) return;
  await apiFetch(`/course-offerings/${offeringId}`, {
    method: 'PATCH',
    body: JSON.stringify({ gradeScale }),
  });
  revalidateLearningPlan(programId, courseId);
}

export async function resetGradeScale(
  programId: string,
  courseId: string,
  offeringId: string,
) {
  await apiFetch(`/course-offerings/${offeringId}`, {
    method: 'PATCH',
    body: JSON.stringify({ gradeScale: null }),
  });
  revalidateLearningPlan(programId, courseId);
}

// Which CLOs one task counts toward, with its points and weight for each. The
// fields are use:<cloId> (checkbox), points:<cloId> and weight:<cloId>.
// "Quiz 1", "Quiz 2"; a type that isn't numbered only gets one from the second.
async function nextAssessmentName(
  offeringId: string,
  type: string,
  numbered: boolean,
) {
  const blueprint = await apiFetch<{ tasks: { name: string }[] }>(
    `/course-offerings/${offeringId}/blueprint`,
  );
  const same = blueprint.tasks.filter(
    (t) => t.name === type || t.name.startsWith(`${type} `),
  ).length;
  return numbered || same > 0 ? `${type} ${same + 1}` : type;
}

export async function addAssessmentTask(
  programId: string,
  courseId: string,
  offeringId: string,
  formData: FormData,
) {
  const cloId = str(formData, 'cloId');
  let name = str(formData, 'name');
  if (!cloId || !name) return;
  // A type picked from the list is numbered like in the learning plan.
  const type = ASSESSMENT_TYPES.find(([t]) => t === name);
  if (type) name = await nextAssessmentName(offeringId, ...type);
  const weight = optInt(formData, 'weight') ?? 0;
  const maxScore = optInt(formData, 'maxScore') ?? 100;
  const task = await apiFetch<{ id: string }>(
    `/course-offerings/${offeringId}/assessment-tasks`,
    {
      method: 'POST',
      body: JSON.stringify({
        cloId,
        name,
        weight,
        maxScore,
        learningPlanEntryId: str(formData, 'week') || undefined,
      }),
    },
  );
  // Ticked "also counts toward" CLOs: one score, the points shared out evenly
  // (any remainder to the first CLO). Each CLO's split can be changed afterwards.
  const also = [...formData.keys()]
    .filter((k) => k.startsWith('also:'))
    .map((k) => k.slice(5))
    .filter((id) => id !== cloId);
  if (also.length > 0) {
    const ids = [cloId, ...also];
    const share = Math.floor(maxScore / ids.length);
    await apiFetch(`/assessment-tasks/${task.id}/clos`, {
      method: 'PUT',
      body: JSON.stringify({
        clos: ids.map((id, i) => ({
          cloId: id,
          points: i === 0 ? maxScore - share * (ids.length - 1) : share,
          weight,
        })),
      }),
    });
  }
  revalidateLearningPlan(programId, courseId);
}

// One CLO's points and weight of a task shared between CLOs.
export async function updateTaskShare(
  programId: string,
  courseId: string,
  taskId: string,
  cloId: string,
  formData: FormData,
) {
  await apiFetch(`/assessment-tasks/${taskId}/clos/${cloId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      points: optInt(formData, 'points') ?? 0,
      weight: optInt(formData, 'weight') ?? 0,
    }),
  });
  revalidateLearningPlan(programId, courseId);
}

export async function updateAssessmentTask(
  programId: string,
  courseId: string,
  taskId: string,
  formData: FormData,
) {
  const name = str(formData, 'name');
  if (!name) return;
  await apiFetch(`/assessment-tasks/${taskId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      name,
      weight: optInt(formData, 'weight') ?? 0,
      maxScore: optInt(formData, 'maxScore') ?? 100,
      // The week select is only on the form in the blueprint.
      ...(formData.has('week')
        ? { learningPlanEntryId: str(formData, 'week') || null }
        : {}),
    }),
  });
  // The first CLO's points of a shared task, only when they were edited.
  const points = str(formData, 'points');
  if (points && points !== str(formData, 'pointsWas')) {
    await apiFetch(`/assessment-tasks/${taskId}/clos/${str(formData, 'cloId')}`, {
      method: 'PATCH',
      body: JSON.stringify({ points: Number(points) }),
    });
  }
  revalidateLearningPlan(programId, courseId);
}

// Adds an assessment (e.g. "Quiz") to a learning plan week as a task of the
// offering. Numbered per type ("Quiz 1", "Quiz 2"), assigned to the week's
// target CLOs, and counted toward CLO computation by default.
export async function addEntryAssessment(
  programId: string,
  courseId: string,
  offeringId: string,
  entryId: string,
  entered: string,
) {
  // A type from the list is numbered; any other name is kept as typed.
  const type = ASSESSMENT_TYPES.find(([t]) => t === entered);
  const name = type ? await nextAssessmentName(offeringId, ...type) : entered;
  // The API gives the task every CLO the week targets.
  await apiFetch(
    `/course-offerings/${offeringId}/assessment-tasks`,
    {
      method: 'POST',
      body: JSON.stringify({
        name,
        learningPlanEntryId: entryId,
        included: true,
      }),
    },
  );
  revalidateLearningPlan(programId, courseId);
}

// Which of its week's CLOs an assessment counts toward (at least one). CLOs that
// stay keep their weight; the points are shared out evenly among the chosen.
export async function setEntryTaskClos(
  programId: string,
  courseId: string,
  taskId: string,
  maxScore: number,
  clos: { cloId: string; weight: number }[],
) {
  if (clos.length === 0) return;
  const share = Math.floor(maxScore / clos.length);
  await apiFetch(`/assessment-tasks/${taskId}/clos`, {
    method: 'PUT',
    body: JSON.stringify({
      clos: clos.map((c, i) => ({
        ...c,
        points: i === 0 ? maxScore - share * (clos.length - 1) : share,
      })),
    }),
  });
  revalidateLearningPlan(programId, courseId);
}

export async function setAssessmentIncluded(
  programId: string,
  courseId: string,
  taskId: string,
  included: boolean,
) {
  await apiFetch(`/assessment-tasks/${taskId}`, {
    method: 'PATCH',
    body: JSON.stringify({ included }),
  });
  revalidateLearningPlan(programId, courseId);
}

export async function setAssessmentClo(
  programId: string,
  courseId: string,
  taskId: string,
  formData: FormData,
) {
  await apiFetch(`/assessment-tasks/${taskId}`, {
    method: 'PATCH',
    body: JSON.stringify({ cloId: str(formData, 'cloId') || null }),
  });
  revalidateLearningPlan(programId, courseId);
}

export async function deleteAssessmentTask(programId: string, courseId: string, taskId: string) {
  await apiFetch(`/assessment-tasks/${taskId}`, { method: 'DELETE' });
  revalidateLearningPlan(programId, courseId);
}

export async function setPloAssessmentTarget(
  programId: string,
  curriculumCourseId: string,
  isPloAssessmentTarget: boolean,
) {
  await apiFetch(`/curriculum-courses/${curriculumCourseId}`, {
    method: 'PATCH',
    body: JSON.stringify({ isPloAssessmentTarget }),
  });
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}`);
  revalidatePath(`/programs/${programId}/mappings`);
}

export async function updateCourseDetails(
  programId: string,
  courseId: string,
  formData: FormData,
) {
  const code = str(formData, 'code');
  const title = str(formData, 'title');
  const description = str(formData, 'description');
  const prerequisites = str(formData, 'prerequisites');
  const prerequisiteRemarks = str(formData, 'prerequisiteRemarks');

  await apiFetch(`/courses/${courseId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      code,
      title,
      description: description || undefined,
      credits: optInt(formData, 'credits'),
      lectureHours: optInt(formData, 'lectureHours'),
      labHours: optInt(formData, 'labHours'),
      weeks: optInt(formData, 'weeks'),
      // Empty clears it.
      prerequisites: prerequisites || null,
      prerequisiteRemarks: prerequisiteRemarks || null,
    }),
  });

  revalidatePath(`/programs/${programId}/courses/${courseId}`);
  revalidatePath(`/programs/${programId}`, 'layout');
}

// Creates the offering and, when asked, copies a learning plan (and the
// reusable syllabus details) from another offering. Returns the new id.
async function createOfferingWithCopy(
  courseId: string,
  formData: FormData,
): Promise<string | null> {
  const academicTermId = str(formData, 'academicTermId');
  if (!academicTermId) return null;

  const offering = await apiFetch<{ id: string }>('/course-offerings', {
    method: 'POST',
    body: JSON.stringify({
      courseId,
      academicTermId,
      section: str(formData, 'section') || undefined,
      instructorName: str(formData, 'instructorName') || undefined,
    }),
  });

  const copyFromOfferingId = str(formData, 'copyLearningPlanFromOfferingId');
  if (copyFromOfferingId) {
    const sourceEntries = await apiFetch<
      Array<{
        weekLabel: string;
        displayOrder: number;
        topics: string;
        lessonOutcome: string | null;
        coLabels: string | null;
        methodology: string | null;
        learningResources: string | null;
        assessment: string | null;
      }>
    >(`/learning-plan-entries?courseOfferingId=${copyFromOfferingId}`);

    await Promise.all(
      sourceEntries.map((entry) =>
        apiFetch('/learning-plan-entries', {
          method: 'POST',
          body: JSON.stringify({
            courseOfferingId: offering.id,
            weekLabel: entry.weekLabel,
            displayOrder: entry.displayOrder,
            topics: entry.topics,
            lessonOutcome: entry.lessonOutcome ?? undefined,
            coLabels: entry.coLabels ?? undefined,
            methodology: entry.methodology ?? undefined,
            learningResources: entry.learningResources ?? undefined,
            assessment: entry.assessment ?? undefined,
          }),
        }),
      ),
    );

    const source = await apiFetch<{
      modality: string | null;
      references: string | null;
      classroomPolicies: string | null;
      courseworkWeight: number;
    }>(`/course-offerings/${copyFromOfferingId}`);
    await apiFetch(`/course-offerings/${offering.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        modality: source.modality,
        references: source.references,
        classroomPolicies: source.classroomPolicies,
        courseworkWeight: source.courseworkWeight,
      }),
    });
  }

  return offering.id;
}

// Starts a new learning plan for the next instructor from an existing one,
// then opens it on the public course page.
export async function reuseLearningPlan(
  programId: string,
  courseId: string,
  sourceOfferingId: string,
  formData: FormData,
) {
  formData.set('copyLearningPlanFromOfferingId', sourceOfferingId);
  const newId = await createOfferingWithCopy(courseId, formData);
  revalidateCoursePaths(programId, courseId);
  if (newId) redirect(`/programs/${programId}/courses/${courseId}?offeringId=${newId}`);
}

// The form gives a number of weeks; a label that isn't week numbers is typed.
function submittedWeekLabel(formData: FormData): string {
  const count = optInt(formData, 'weekCount');
  return count ? weekLabel(1, count) : str(formData, 'weekLabel');
}

// Relabels a plan's entries so their weeks follow on from one another.
async function renumberWeeks(offeringId: string) {
  const entries = await apiFetch<{ id: string; weekLabel: string }[]>(
    `/learning-plan-entries?courseOfferingId=${offeringId}`,
  );
  await Promise.all(
    renumberedWeeks(entries).map(({ id, weekLabel: label }) =>
      apiFetch(`/learning-plan-entries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ weekLabel: label }),
      }),
    ),
  );
}

export async function createLearningPlanEntry(
  programId: string,
  courseId: string,
  courseOfferingId: string,
  formData: FormData,
) {
  const label = submittedWeekLabel(formData);
  const topics = str(formData, 'topics');
  if (!label || !topics) return;

  const existing = await apiFetch<{ displayOrder: number }[]>(
    `/learning-plan-entries?courseOfferingId=${courseOfferingId}`,
  );
  const nextOrder = 1 + existing.reduce((max, e) => Math.max(max, e.displayOrder), 0);
  const cloLabels = formData.getAll('cloLabels').map(String).filter(Boolean);

  await apiFetch('/learning-plan-entries', {
    method: 'POST',
    body: JSON.stringify({
      courseOfferingId,
      weekLabel: label,
      topics,
      displayOrder: nextOrder,
      lessonOutcome: str(formData, 'lessonOutcome') || undefined,
      coLabels: cloLabels.length > 0 ? cloLabels.join(',') : undefined,
      methodology: str(formData, 'methodology') || undefined,
      learningResources: str(formData, 'learningResources') || undefined,
      assessment: str(formData, 'assessment') || undefined,
    }),
  });
  await renumberWeeks(courseOfferingId);

  revalidateCoursePaths(programId, courseId);
}

export async function reorderLearningPlanEntries(
  programId: string,
  courseId: string,
  entryIds: string[],
) {
  await Promise.all(
    entryIds.map((entryId, i) =>
      apiFetch(`/learning-plan-entries/${entryId}`, {
        method: 'PATCH',
        body: JSON.stringify({ displayOrder: i + 1 }),
      }),
    ),
  );
  if (entryIds.length > 0) {
    const entry = await apiFetch<{ courseOfferingId: string }>(
      `/learning-plan-entries/${entryIds[0]}`,
    );
    await renumberWeeks(entry.courseOfferingId);
  }

  revalidateCoursePaths(programId, courseId);
}

// Archiving hides a learning plan from the lists but keeps all its data.
export async function setLearningPlanArchived(
  programId: string,
  courseId: string,
  offeringId: string,
  archived: boolean,
) {
  await apiFetch(`/course-offerings/${offeringId}`, {
    method: 'PATCH',
    body: JSON.stringify({ archived }),
  });
  revalidateCoursePaths(programId, courseId);
}

// Permanent: also removes the plan's entries, blueprint and enrolled-student records.
export async function deleteLearningPlan(
  programId: string,
  courseId: string,
  offeringId: string,
) {
  await apiFetch(`/course-offerings/${offeringId}`, { method: 'DELETE' });
  revalidateCoursePaths(programId, courseId);
}

export async function deleteLearningPlanEntry(
  programId: string,
  courseId: string,
  entryId: string,
) {
  const entry = await apiFetch<{ courseOfferingId: string }>(
    `/learning-plan-entries/${entryId}`,
  );
  await apiFetch(`/learning-plan-entries/${entryId}`, { method: 'DELETE' });
  await renumberWeeks(entry.courseOfferingId);
  revalidateCoursePaths(programId, courseId);
}

function revalidateCoursePaths(programId: string, courseId: string) {
  revalidatePath(`/programs/${programId}/courses/${courseId}`);
  revalidatePath(`/programs/${programId}/courses/${courseId}/learning-plan`);
  revalidatePath(`/programs/${programId}`, 'layout');
  revalidatePath(`/programs/${programId}/mappings`);
  revalidatePath(`/programs/${programId}/courses/${courseId}`);
  revalidatePath(`/programs/${programId}/mappings`);
}

export async function createClo(
  programId: string,
  courseId: string,
  curriculumVersionId: string,
  formData: FormData,
) {
  const description = str(formData, 'description');

  const existing = await apiFetch<Clo[]>(
    `/clos?courseId=${courseId}&curriculumVersionId=${curriculumVersionId}`,
  );
  const nextNumber =
    1 +
    existing.reduce((max, clo) => {
      const n = Number(clo.code.match(/^CLO(\d+)$/)?.[1]);
      return Number.isFinite(n) ? Math.max(max, n) : max;
    }, 0);
  const code = `CLO${nextNumber}`;

  await apiFetch('/clos', {
    method: 'POST',
    body: JSON.stringify({
      courseId,
      curriculumVersionId,
      code,
      description,
      displayOrder: optInt(formData, 'displayOrder') ?? nextNumber,
    }),
  });

  revalidateCoursePaths(programId, courseId);
}

export async function deleteClo(programId: string, courseId: string, cloId: string) {
  await apiFetch(`/clos/${cloId}`, { method: 'DELETE' });
  revalidateCoursePaths(programId, courseId);
}

export async function updateCloText(
  programId: string,
  courseId: string,
  cloId: string,
  description: string,
) {
  await apiFetch(`/clos/${cloId}`, {
    method: 'PATCH',
    body: JSON.stringify({ description }),
  });
  revalidateCoursePaths(programId, courseId);
}

export async function setCloLock(
  programId: string,
  courseId: string,
  cloId: string,
  isLocked: boolean,
) {
  await apiFetch(`/clos/${cloId}`, {
    method: 'PATCH',
    body: JSON.stringify({ isLocked }),
  });
  revalidateCoursePaths(programId, courseId);
}

export async function duplicateCloToVersion(
  programId: string,
  courseId: string,
  cloId: string,
  formData: FormData,
) {
  const curriculumVersionId = str(formData, 'targetCurriculumVersionId');
  if (!curriculumVersionId) return;

  await apiFetch(`/clos/${cloId}/duplicate`, {
    method: 'POST',
    body: JSON.stringify({ curriculumVersionId }),
  });

  revalidateCoursePaths(programId, courseId);
}

export type UploadAttainmentSheetState = AttainmentUploadResult | { error: string } | null;

export async function uploadAttainmentSheet(
  programId: string,
  courseId: string,
  _prevState: UploadAttainmentSheetState,
  formData: FormData,
): Promise<UploadAttainmentSheetState> {
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return { error: 'Choose a file to upload.' };
  }

  const apiForm = new FormData();
  apiForm.set('file', file);
  apiForm.set('programId', programId);

  const offeringId = str(formData, 'offeringId');
  if (offeringId) apiForm.set('offeringId', offeringId);

  const schoolYear = str(formData, 'schoolYear');
  const [schoolYearStart, schoolYearEnd] = schoolYear.split('-');
  if (schoolYearStart) apiForm.set('schoolYearStart', schoolYearStart);
  if (schoolYearEnd) apiForm.set('schoolYearEnd', schoolYearEnd);

  const semester = str(formData, 'semester');
  if (semester) apiForm.set('semester', semester);

  const section = str(formData, 'section');
  if (section) apiForm.set('section', section);

  try {
    const result = await apiFetch<AttainmentUploadResult>('/attainment-uploads', {
      method: 'POST',
      body: apiForm,
    });
    revalidateCoursePaths(programId, courseId);
    revalidatePath(`/programs/${programId}/clo-attainments`);
    revalidatePath(`/programs/${programId}/plo-attainments`);
    revalidatePath(`/programs/${programId}/courses/${courseId}/cqi`);
    return result;
  } catch (err) {
    return { error: err instanceof ApiError ? mappingLevelErrorMessage(err) : 'Upload failed.' };
  }
}

export async function updateLearningPlanEntry(
  programId: string,
  courseId: string,
  entryId: string,
  formData: FormData,
) {
  const label = submittedWeekLabel(formData);
  const topics = str(formData, 'topics');
  if (!label || !topics) return;

  const cloLabels = formData.getAll('cloLabels').map(String).filter(Boolean);

  // Cleared optional fields go to null so they are removed, not left stale.
  const saved = await apiFetch<{ courseOfferingId: string }>(
    `/learning-plan-entries/${entryId}`,
    {
    method: 'PATCH',
    body: JSON.stringify({
      weekLabel: label,
      topics,
      lessonOutcome: str(formData, 'lessonOutcome') || null,
      coLabels: cloLabels.length > 0 ? cloLabels.join(',') : null,
      methodology: str(formData, 'methodology') || null,
      learningResources: str(formData, 'learningResources') || null,
    }),
  });
  await renumberWeeks(saved.courseOfferingId);

  revalidateCoursePaths(programId, courseId);
}

// Adds a syllabus (one learning plan, assessments and details for a term and
// instructor) and opens it on the public course page.
export async function addSyllabus(
  programId: string,
  courseId: string,
  formData: FormData,
) {
  const newId = await createOfferingWithCopy(courseId, formData);
  // An existing syllabus PDF, read to fill the new syllabus.
  const file = formData.get('syllabusPdf');
  let imported = '';
  if (newId && file instanceof File && file.size > 0) {
    const body = new FormData();
    body.set('file', file);
    try {
      const r = await apiFetch<{
        weeks: number;
        tasks: number;
        closMatched: number;
        closCreated: number;
        gradeBands: number;
        references: number;
        warnings: string[];
      }>(`/course-offerings/${newId}/import-pdf`, { method: 'POST', body });
      imported = [
        `Read from the PDF: ${r.closMatched + r.closCreated} CLOs, ${r.tasks} assessment tasks, ${r.weeks} weeks of learning plan, ${r.gradeBands} grade bands, ${r.references} references.`,
        ...r.warnings,
        'Please review everything, tables in PDFs can be read wrongly.',
      ].join(' ');
    } catch (err) {
      console.error('Syllabus PDF import failed', err);
      imported = `The syllabus was added, but the PDF could not be read: ${
        err instanceof ApiError ? err.message.slice(0, 200) : 'upload failed'
      }`;
    }
  } else if (newId && file instanceof File && file.size === 0 && file.name) {
    imported = 'The PDF was empty, so nothing was imported.';
  }
  revalidateCoursePaths(programId, courseId);
  if (newId) {
    redirect(
      `/programs/${programId}/courses/${courseId}?offeringId=${newId}${
        imported ? `&imported=${encodeURIComponent(imported.slice(0, 600))}` : ''
      }`,
    );
  }
}

export async function updateSyllabusInfo(
  programId: string,
  courseId: string,
  offeringId: string,
  formData: FormData,
) {
  const academicTermId = str(formData, 'academicTermId');
  if (!academicTermId) return;
  await apiFetch(`/course-offerings/${offeringId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      academicTermId,
      section: str(formData, 'section') || null,
      instructorName: str(formData, 'instructorName') || null,
    }),
  });
  revalidateCoursePaths(programId, courseId);
  const redirectTo = str(formData, 'redirectTo');
  if (redirectTo.startsWith('/programs/')) redirect(redirectTo);
}

// Creates the syllabus copy only when the draft row is saved (Copy itself
// persists nothing), so cancelling leaves no trace.
export async function saveSyllabusCopy(
  programId: string,
  courseId: string,
  sourceOfferingId: string,
  formData: FormData,
) {
  formData.set('copyLearningPlanFromOfferingId', sourceOfferingId);
  try {
    await createOfferingWithCopy(courseId, formData);
  } catch (err) {
    // Most likely the term + section already exists; reopen the draft.
    if (err instanceof ApiError) {
      redirect(`/programs/${programId}/courses/${courseId}?copy=${sourceOfferingId}&copyError=1`);
    }
    throw err;
  }
  revalidateCoursePaths(programId, courseId);
  redirect(`/programs/${programId}/courses/${courseId}`);
}

