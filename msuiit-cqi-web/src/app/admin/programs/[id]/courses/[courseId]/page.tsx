import Link from "next/link";
import { notFound } from "next/navigation";
import {
  apiFetch,
  ApiError,
  type AcademicTerm,
  type Clo,
  type Course,
  type CourseOffering,
  type CurriculumCourse,
  type CurriculumVersion,
  type Program,
} from "@/lib/api";
import {
  createClo,
  deleteClo,
  duplicateCloToVersion,
  setCloLock,
  updateCourseDetails,
} from "../../../../actions";
import { CourseAdminTabs } from "./course-admin-tabs";
import { DeleteButton } from "@/components/icon-buttons";
import { DownloadAttainmentTemplate } from "@/app/programs/[id]/courses/[courseId]/download-attainment-template";
import { AttainmentUploadForm } from "@/app/programs/[id]/courses/[courseId]/attainment-upload-form";

export const dynamic = "force-dynamic";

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

async function getCourse(id: string): Promise<Course> {
  try {
    return await apiFetch<Course>(`/courses/${id}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }
}

export default async function AdminCourseClosPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; courseId: string }>;
  searchParams: Promise<{ curriculumVersionId?: string }>;
}) {
  const { id, courseId } = await params;
  const { curriculumVersionId: versionIdParam } = await searchParams;
  const [
    program,
    course,
    curriculumCourses,
    curriculumVersions,
    academicTerms,
    offerings,
  ] = await Promise.all([
    getProgram(id),
    getCourse(courseId),
    apiFetch<CurriculumCourse[]>(`/curriculum-courses?programId=${id}`),
    apiFetch<CurriculumVersion[]>(`/curriculum-versions?programId=${id}`),
    apiFetch<AcademicTerm[]>("/academic-terms"),
    apiFetch<CourseOffering[]>(`/course-offerings?courseId=${courseId}`),
  ]);

  const otherCourses = curriculumCourses
    .map((cc) => cc.course)
    .filter((c) => c.id !== course.id)
    .sort((a, b) => a.code.localeCompare(b.code));

  const boundUpdateCourseDetails = updateCourseDetails.bind(
    null,
    program.id,
    course.id,
  );

  const selectedVersionId = versionIdParam || curriculumVersions[0]?.id;
  const clos = selectedVersionId
    ? await apiFetch<Clo[]>(
        `/clos?courseId=${course.id}&curriculumVersionId=${selectedVersionId}`,
      )
    : [];
  const otherVersions = curriculumVersions.filter(
    (v) => v.id !== selectedVersionId,
  );

  const boundCreateClo = createClo.bind(
    null,
    program.id,
    course.id,
    selectedVersionId ?? "",
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">
          {course.code} — {course.title}
        </h1>
        <a
          href={`/programs/${program.id}/courses/${course.id}`}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-block text-sm text-blue-600 hover:underline dark:text-blue-400"
        >
          View public page &#8599;
        </a>
      </div>

      <CourseAdminTabs programId={program.id} courseId={course.id} />

      <section>
        <h2 className="text-lg font-medium">Course Details</h2>
        <form
          action={boundUpdateCourseDetails}
          className="mt-3 grid gap-3 rounded-md border border-neutral-200 p-4 sm:grid-cols-4 dark:border-neutral-800"
        >
          <label className="text-sm">
            Code
            <input
              name="code"
              required
              maxLength={20}
              defaultValue={course.code}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </label>
          <label className="text-sm sm:col-span-3">
            Title
            <input
              name="title"
              required
              maxLength={255}
              defaultValue={course.title}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </label>
          <label className="text-sm sm:col-span-4">
            Description
            <textarea
              name="description"
              rows={3}
              defaultValue={course.description ?? ""}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </label>
          <label className="text-sm">
            Credits (units)
            <input
              name="credits"
              type="number"
              min={0}
              defaultValue={course.credits ?? ""}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </label>
          <label className="text-sm">
            Lecture hours / week
            <input
              name="lectureHours"
              type="number"
              min={0}
              defaultValue={course.lectureHours ?? ""}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </label>
          <label className="text-sm">
            Lab hours / week
            <input
              name="labHours"
              type="number"
              min={0}
              defaultValue={course.labHours ?? ""}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </label>
          <label className="text-sm">
            Number of weeks
            <input
              name="weeks"
              type="number"
              min={1}
              max={52}
              defaultValue={course.weeks ?? ""}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </label>
          <label className="text-sm">
            Prerequisites
            <select
              name="prerequisites"
              defaultValue={course.prerequisites ?? ""}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            >
              <option value="">None</option>
              {otherCourses.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-4">
            <button
              type="submit"
              className="rounded-md bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
            >
              Save Details
            </button>
          </div>
        </form>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-medium">Course Learning Outcomes</h2>
          {curriculumVersions.length > 0 && (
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
                Switch
              </button>
            </form>
          )}
        </div>

        {curriculumVersions.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-500">
            No curriculum versions set up for this program yet — CLOs are scoped
            per version, so{" "}
            <Link href={`/admin/programs/${program.id}`} className="underline">
              add one above
            </Link>
            .
          </p>
        ) : clos.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-500">
            No CLOs yet for this curriculum version.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-neutral-200 rounded-md border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
            {clos.map((clo) => (
              <li
                key={clo.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <div className="text-sm">
                  <span className="font-medium">{clo.code}</span>
                  {clo.isLocked && (
                    <span className="ml-2 rounded-full bg-neutral-200 px-2 py-0.5 text-xs font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                      Locked
                    </span>
                  )}
                  <span className="ml-2 text-neutral-600 dark:text-neutral-400">
                    {clo.description}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {otherVersions.length > 0 && (
                    <form
                      action={duplicateCloToVersion.bind(
                        null,
                        program.id,
                        course.id,
                        clo.id,
                      )}
                      className="flex items-center gap-1"
                    >
                      <select
                        name="targetCurriculumVersionId"
                        defaultValue=""
                        className="rounded-md border border-neutral-300 px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                      >
                        <option value="" disabled>
                          Copy to version&hellip;
                        </option>
                        {otherVersions.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.code}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="text-xs text-neutral-600 hover:underline dark:text-neutral-400"
                      >
                        Copy
                      </button>
                    </form>
                  )}
                  <form
                    action={setCloLock.bind(
                      null,
                      program.id,
                      course.id,
                      clo.id,
                      !clo.isLocked,
                    )}
                  >
                    <button
                      type="submit"
                      className="text-sm text-neutral-600 hover:underline dark:text-neutral-400"
                    >
                      {clo.isLocked ? "Unlock" : "Lock"}
                    </button>
                  </form>
                  {!clo.isLocked && (
                    <form
                      action={deleteClo.bind(
                        null,
                        program.id,
                        course.id,
                        clo.id,
                      )}
                    >
                      <DeleteButton />
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {selectedVersionId && (
          <form
            action={boundCreateClo}
            className="mt-3 grid gap-3 rounded-md border border-neutral-200 p-4 sm:grid-cols-4 dark:border-neutral-800"
          >
            <p className="text-xs text-neutral-500 sm:col-span-4">
              Code is assigned automatically (CLO{clos.length + 1}) for the
              selected curriculum version.
            </p>
            <label className="text-sm sm:col-span-3">
              Description
              <input
                name="description"
                required
                className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              />
            </label>
            <label className="text-sm">
              Display order
              <input
                name="displayOrder"
                type="number"
                placeholder={String(clos.length + 1)}
                className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              />
            </label>
            <div className="sm:col-span-4">
              <button
                type="submit"
                className="rounded-md bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
              >
                Add CLO
              </button>
            </div>
          </form>
        )}
      </section>

      <section>
        <h2 className="text-lg font-medium">Attainment Sheet</h2>
        {clos.length > 0 && (
          <div className="mt-3 rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
            <h3 className="text-sm font-medium">
              1. Download a blank attainment sheet
            </h3>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              Fill this in with student scores, then upload the same file below.
            </p>
            <div className="mt-2">
              <DownloadAttainmentTemplate
                courseCode={course.code}
                clos={clos}
              />
            </div>
          </div>
        )}
        <div className="mt-3">
          <AttainmentUploadForm
            programId={program.id}
            courseId={course.id}
            academicTerms={academicTerms}
            offerings={offerings}
          />
        </div>
      </section>
    </div>
  );
}
