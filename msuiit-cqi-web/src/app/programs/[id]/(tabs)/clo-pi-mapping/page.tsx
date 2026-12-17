import Link from 'next/link';
import { SetupLinks } from '@/app/programs/[id]/setup-links';
import { canChairProgram, getMe } from '@/lib/me';
import { notFound } from 'next/navigation';
import {
  apiFetch,
  ApiError,
  type Clo,
  type CurriculumVersion,
  type CloPiMapping,
  type CloPloMapping,
  type Course,
  type MappingLevel,
  type Plo,
  type Program,
} from '@/lib/api';
import { buildLevelColors } from '@/lib/mapping-level-colors';
import { ClampableText } from '@/components/clampable-text';
import { ExpandAllCheckbox } from '@/components/expand-all-checkbox';
import { PiLevelCell } from './pi-cell';

export const dynamic = 'force-dynamic';

type CourseWithClos = Course & { clos: Clo[] };

async function getProgram(id: string): Promise<Program> {
  try {
    return await apiFetch<Program>(`/programs/${id}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }
}

export default async function CloPiMappingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ curriculumVersionId?: string }>;
}) {
  const { id } = await params;
  const { curriculumVersionId: versionIdParam } = await searchParams;
  const program = await getProgram(id);
  const canEdit = canChairProgram(await getMe(), program.id);

  const [curriculumVersions, plos, mappingLevels] = await Promise.all([
    apiFetch<CurriculumVersion[]>(`/curriculum-versions?programId=${program.id}`),
    apiFetch<Plo[]>(`/plos?programId=${program.id}`),
    apiFetch<MappingLevel[]>(`/mapping-levels?programId=${program.id}`),
  ]);
  const levelColors = buildLevelColors(mappingLevels);

  if (curriculumVersions.length === 0) {
    return (
      <p className="text-sm text-neutral-500">
        No curriculum versions set up for this program yet — CLO-PI mapping
        is scoped per version, and the first course added creates one.
        <SetupLinks programId={program.id} canEdit={canEdit} />
      </p>
    );
  }

  const selectedVersionId = versionIdParam || curriculumVersions[0].id;
  const [courses, mappings, piMappings] = await Promise.all([
    apiFetch<CourseWithClos[]>(
      `/courses?programId=${program.id}&curriculumVersionId=${selectedVersionId}`,
    ),
    apiFetch<CloPloMapping[]>(`/mappings?curriculumVersionId=${selectedVersionId}`),
    apiFetch<CloPiMapping[]>(`/clo-pi-mappings?curriculumVersionId=${selectedVersionId}`),
  ]);

  const mappingByCloAndPlo = new Map<string, CloPloMapping>();
  for (const m of mappings) {
    mappingByCloAndPlo.set(`${m.cloId}::${m.ploId}`, m);
  }
  const piMappingByCloAndPi = new Map<string, CloPiMapping>();
  for (const m of piMappings) {
    piMappingByCloAndPi.set(`${m.cloId}::${m.piId}`, m);
  }
  const piByPlo = new Map(plos.map((p) => [p.id, p.performanceIndicators ?? []]));

  return (
    <div className="flex flex-1 flex-col space-y-4">
      <div>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Refine an existing CLO-PLO mapping by setting the level at which
          the CLO evidences each individual Performance Indicator, and how
          it&apos;s assessed. Only CLO×PLO pairs already mapped on the{' '}
          <Link
            href={`/programs/${program.code}/mappings?curriculumVersionId=${selectedVersionId}`}
            className="underline"
          >
            CLO-PLO Mapping
          </Link>{' '}
          tab can be given a PI here.
        </p>
      </div>

      <form method="get" className="flex items-end gap-2">
        <label className="text-sm">
          Curriculum Version
          <select
            name="curriculumVersionId"
            defaultValue={selectedVersionId}
            className="mt-1 block w-48 rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          >
            {curriculumVersions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.code}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="rounded-md border border-neutral-200 px-3 py-1.5 text-sm hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600"
        >
          View
        </button>
      </form>

      {courses.length === 0 || plos.length === 0 ? (
        <p className="text-sm text-neutral-500">
          {courses.length === 0
            ? 'No courses set up for this program yet.'
            : 'No PLOs set up for this program yet.'}
          <SetupLinks
            programId={program.id}
            canEdit={canEdit}
            needPlos={plos.length === 0}
            needCourses={courses.length === 0}
          />
        </p>
      ) : (
        <div className="clo-expand-scope space-y-2">
          <ExpandAllCheckbox />
          <div className="max-h-[70vh] overflow-auto rounded-md border border-neutral-200 dark:border-neutral-800">
          <table className="min-w-full border-collapse text-sm">
            <thead className="sticky top-0 z-20 bg-neutral-100 dark:bg-neutral-900">
              <tr>
                <th
                  rowSpan={2}
                  className="sticky left-0 z-30 w-36 bg-neutral-100 px-3 py-2 text-left align-bottom dark:bg-neutral-900"
                >
                  Course
                </th>
                <th
                  rowSpan={2}
                  className="z-30 w-64 bg-neutral-100 px-3 py-2 text-left align-bottom dark:bg-neutral-900"
                >
                  CLO
                </th>
                {plos.map((plo) => {
                  const pis = piByPlo.get(plo.id) ?? [];
                  return (
                    <th
                      key={plo.id}
                      colSpan={Math.max(pis.length, 1)}
                      className="border-l border-neutral-200 px-3 py-2 text-center dark:border-neutral-800"
                      title={plo.description}
                    >
                      {plo.code}
                    </th>
                  );
                })}
              </tr>
              <tr>
                {plos.map((plo) => {
                  const pis = piByPlo.get(plo.id) ?? [];
                  return pis.length === 0 ? (
                    <th
                      key={plo.id}
                      className="w-20 border-l border-neutral-200 px-2 py-1.5 text-center text-xs font-medium text-neutral-500 dark:border-neutral-800 dark:text-neutral-400"
                    >
                      &mdash;
                    </th>
                  ) : (
                    pis.map((pi, piIdx) => (
                      <th
                        key={pi.id}
                        title={pi.description}
                        className={`w-20 px-2 py-1.5 text-center text-xs font-medium text-neutral-500 dark:text-neutral-400 ${
                          piIdx === 0 ? 'border-l border-neutral-200 dark:border-neutral-800' : ''
                        }`}
                      >
                        {pi.code}
                      </th>
                    ))
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {courses.map((course) =>
                course.clos.length === 0 ? (
                  // A course with no CLOs yet still gets a row, so it can be found.
                  <tr key={course.id} className="border-t border-neutral-200 dark:border-neutral-800">
                    <td className="sticky left-0 z-10 w-36 whitespace-nowrap bg-white px-3 py-1.5 align-top font-medium dark:bg-neutral-950">
                      <Link
                        href={`/programs/${program.code}/courses/${course.id}?from=clo-pi-mapping`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline"
                      >
                        <div>{course.code}</div>
                        <div className="whitespace-normal text-xs font-normal text-neutral-500 dark:text-neutral-400">
                          {course.title}
                        </div>
                      </Link>
                    </td>
                    <td
                      colSpan={
                        1 +
                        plos.reduce((n, plo) => n + Math.max(1, (piByPlo.get(plo.id) ?? []).length), 0)
                      }
                      className="px-3 py-1.5 align-top text-xs italic text-neutral-500 dark:text-neutral-400"
                    >
                      No CLOs yet — open the course to add them.
                    </td>
                  </tr>
                ) : (
                course.clos.map((clo, cloIdx) => (
                  <tr
                    key={clo.id}
                    className="border-t border-neutral-200 dark:border-neutral-800"
                  >
                    {cloIdx === 0 && (
                      <td
                        rowSpan={course.clos.length}
                        className="sticky left-0 z-10 w-36 whitespace-nowrap bg-white px-3 py-1.5 align-top font-medium dark:bg-neutral-950"
                      >
                        <Link
                          href={`/programs/${program.code}/courses/${course.id}?from=clo-pi-mapping`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline"
                        >
                          <div>{course.code}</div>
                          <div className="whitespace-normal text-xs font-normal text-neutral-500 dark:text-neutral-400">
                            {course.title}
                          </div>
                        </Link>
                      </td>
                    )}
                    <td className="w-64 bg-white px-3 py-1.5 align-top dark:bg-neutral-950">
                      <div className="font-medium text-neutral-800 dark:text-neutral-200">
                        {clo.code}
                      </div>
                      <ClampableText
                        text={clo.description}
                        className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400"
                      />
                    </td>
                    {plos.map((plo) => {
                      const mapping = mappingByCloAndPlo.get(`${clo.id}::${plo.id}`);
                      const pis = piByPlo.get(plo.id) ?? [];

                      if (pis.length === 0) {
                        return (
                          <td
                            key={plo.id}
                            className="border-l border-neutral-200 px-2 py-1.5 text-center text-neutral-300 dark:border-neutral-800 dark:text-neutral-700"
                          >
                            &mdash;
                          </td>
                        );
                      }

                      return pis.map((pi, piIdx) => {
                        const piMapping = piMappingByCloAndPi.get(`${clo.id}::${pi.id}`);
                        return (
                          <td
                            key={pi.id}
                            className={`px-1 py-1.5 align-top ${
                              piIdx === 0 ? 'border-l border-neutral-200 dark:border-neutral-800' : ''
                            }`}
                          >
                            {mapping ? (
                              <PiLevelCell
                                programCode={program.code}
                                curriculumVersionId={selectedVersionId}
                                cloId={clo.id}
                                piId={pi.id}
                                initialMappingLevelId={piMapping?.mappingLevelId ?? ''}
                                initialAssessmentMethod={piMapping?.assessmentMethod ?? null}
                                mappingLevels={mappingLevels}
                                levelColors={levelColors}
                                readOnly={!canEdit}
                              />
                            ) : (
                              <div className="flex h-7 items-center justify-center text-neutral-300 dark:text-neutral-700">
                                &mdash;
                              </div>
                            )}
                          </td>
                        );
                      });
                    })}
                  </tr>
                ))
                ),
              )}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  );
}
