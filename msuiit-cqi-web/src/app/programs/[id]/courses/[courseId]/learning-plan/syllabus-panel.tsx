import { cloShade } from "@/lib/clo-shades";
import { DefaultSubmit } from "@/components/default-submit";
import { USER_NAMES_LIST, UserNames } from "@/components/user-names";
import {
  apiFetch,
  type AcademicTerm,
  type CourseOffering,
  type LearningPlanEntry,
  type OfferingBlueprint,
} from "@/lib/api";
import {
  addAssessmentTask,
  deleteAssessmentTask,
  resetGradeScale,
  saveGradeScale,
  saveOfferingClo,
  setAssessmentClo,
  updateAssessmentTask,
  updateTaskShare,
  updateOfferingSignatories,
  updateOfferingSyllabusDetails,
} from "@/app/actions";
import { AutoSubmitInput } from "@/components/auto-submit-input";
import { TaxonomyPicker } from "@/app/programs/[id]/courses/[courseId]/learning-plan/taxonomy-picker";
import { EvidencePicker } from "@/app/programs/[id]/courses/[courseId]/learning-plan/evidence-picker";
import { WeightInput } from "@/components/weight-input";
import { ASSESSMENT_TYPES,
  EVIDENCE_REFERENCES } from "@/app/programs/[id]/courses/[courseId]/learning-plan/presets";
import { ReferencesList } from "@/app/programs/[id]/courses/[courseId]/learning-plan/references-list";
import { AutoSubmitTextarea } from "@/components/auto-submit-textarea";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { DeleteButton } from "@/components/icon-buttons";

const input =
  "mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900";
const cellInput =
  "w-full rounded border border-neutral-300 bg-white px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900";
const SEMESTER_OPTIONS = ["First Semester", "Second Semester", "Summer"];
const MODALITIES = [
  "Face-to-Face",
  "Blended Learning",
  "Fully Online",
  "Hybrid",
];
const SEMESTER_NAMES = {
  FIRST: "First Semester",
  SECOND: "Second Semester",
  SUMMER: "Summer",
} as const;

const exportLink =
  "rounded-md border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900";

// CLO weights and assessment tasks for one offering. Shown on its own, ahead
// of the learning plan.
export async function BlueprintPanel({
  programId,
  courseId,
  offering,
  blueprint,
}: {
  programId: string;
  courseId: string;
  offering: CourseOffering;
  blueprint: OfferingBlueprint;
}) {
  const weeks = await apiFetch<LearningPlanEntry[]>(
    `/learning-plan-entries?courseOfferingId=${offering.id}`,
  ).catch(() => []);
  const weekOptions = weeks.map((w) => (
    <option key={w.id} value={w.id}>
      {w.weekLabel}
    </option>
  ));
  const earlier = await apiFetch<string[]>(
    "/course-offerings/evidence-references",
  ).catch(() => []);
  const evidenceOptions = [...new Set([...EVIDENCE_REFERENCES, ...earlier])].sort(
    (a, b) => a.localeCompare(b),
  );
  const cloWeightTotal = blueprint.clos.reduce(
    (sum, { setting }) => sum + (setting?.weight ?? 0),
    0,
  );
  const unassigned = blueprint.tasks.filter((t) => t.included && !t.cloId);
  const excluded = blueprint.tasks.filter((t) => !t.included);
  // A task shared with other CLOs weighs differently in each one.
  const taskTotal = (cloId: string) =>
    blueprint.tasks
      .filter(
        (t) =>
          t.included &&
          (t.cloId === cloId || t.clos?.some((l) => l.cloId === cloId)),
      )
      .reduce(
        (sum, t) =>
          sum + (t.clos?.find((l) => l.cloId === cloId)?.weight ?? t.weight),
        0,
      );

  return (
      <details className="rounded-md border border-neutral-200 dark:border-neutral-800">
        <summary className="cursor-pointer select-none px-3 py-2 text-sm font-medium">
          Assessment blueprint (CLO weights &amp; assessment tasks)
        </summary>
        <div className="space-y-4 border-t border-neutral-200 p-3 dark:border-neutral-800">
          {blueprint.clos.length === 0 ? (
            <p className="text-sm text-neutral-500">
              No CLOs defined yet for this course.
            </p>
          ) : (
            <>
              <p className="text-xs text-neutral-500">
                Pick the assessments that compute each CLO. A CLO&apos;s tasks
                should total 100%, and the CLO weights should total 100%.
                Changes save when you leave a field.
              </p>
              {cloWeightTotal !== 100 && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  CLO weights total {cloWeightTotal}% (should be 100%).
                </p>
              )}

              <datalist id="assessment-types">
                {ASSESSMENT_TYPES.map(([type]) => (
                  <option key={type} value={type} />
                ))}
              </datalist>

              {blueprint.clos.map(({ clo, setting }, index) => {
                const tasks = blueprint.tasks.filter(
                  (t) => t.included && t.cloId === clo.id,
                );
                const total = taskTotal(clo.id);
                // Tasks that belong to another CLO but count here too.
                const sharedIn = blueprint.tasks.filter(
                  (t) =>
                    t.included &&
                    t.cloId !== clo.id &&
                    t.clos?.some((l) => l.cloId === clo.id),
                );
                return (
                  <div
                    key={clo.id}
                    className={`space-y-2 rounded-md border p-3 ${cloShade(index)}`}
                  >
                    <form
                      action={saveOfferingClo.bind(
                        null,
                        programId,
                        courseId,
                        offering.id,
                        clo.id,
                      )}
                      className="grid gap-2 sm:grid-cols-6"
                    >
                      <div className="text-sm sm:col-span-6">
                        <span className="font-medium">{clo.code}</span>
                      </div>
                      <label className="text-xs sm:col-span-6">
                        Learning outcome text in this syllabus
                        <AutoSubmitTextarea
                          name="description"
                          rows={2}
                          defaultValue={setting?.description ?? ""}
                          placeholder={clo.description}
                          className={cellInput}
                        />
                      </label>
                      <label className="text-xs">
                        CLO weight (%)
                        <AutoSubmitInput
                          name="weight"
                          type="number"
                          min={0}
                          max={100}
                          defaultValue={setting?.weight ?? 0}
                          className={cellInput}
                        />
                      </label>
                      <label className="text-xs sm:col-span-2">
                        Learning taxonomy (Bloom&apos;s)
                        <TaxonomyPicker
                          name="taxonomy"
                          defaultValue={setting?.taxonomy ?? ""}
                          className={cellInput}
                        />
                      </label>
                      <label className="text-xs sm:col-span-3">
                        Rubric / evidence reference
                        <EvidencePicker
                          name="evidenceReference"
                          defaultValue={setting?.evidenceReference ?? ""}
                          options={evidenceOptions}
                          placeholder="Search or add, e.g. Seatworks and quizzes"
                          className={cellInput}
                        />
                      </label>
                    </form>

                    {(tasks.length > 0 || sharedIn.length > 0) && (
                      <div className="space-y-1">
                        <div className="grid grid-cols-[1fr_5rem_5rem_5rem_7rem_2rem] gap-2 text-xs text-neutral-500">
                          <span>Assessment task</span>
                          <span>Weight (%)</span>
                          <span>Points</span>
                          <span>Max score</span>
                          <span>Week</span>
                          <span />
                        </div>
                        {tasks.map((t) => (
                          <div key={t.id} className="space-y-1">
                          <form
                            action={updateAssessmentTask.bind(
                              null,
                              programId,
                              courseId,
                              t.id,
                            )}
                            key={JSON.stringify([t.name, t.weight, t.maxScore, t.clos])}
                            className="grid grid-cols-[1fr_5rem_5rem_5rem_7rem_2rem] items-center gap-2"
                          >
                            <DefaultSubmit />
                            <AutoSubmitInput
                              name="name"
                              defaultValue={t.name}
                              required
                              className={cellInput}
                            />
                            <WeightInput
                              name="weight"
                              defaultValue={t.weight}
                              max={100 - (total - t.weight)}
                              label={t.name}
                              autoSubmit
                              className={cellInput}
                            />
                            {t.clos?.some((l) => l.cloId === clo.id) ? (
                              <div>
                                <input type="hidden" name="cloId" value={clo.id} />
                                <input
                                  type="hidden"
                                  name="pointsWas"
                                  value={t.clos.find((l) => l.cloId === clo.id)?.points}
                                />
                                <AutoSubmitInput
                                  name="points"
                                  type="number"
                                  min={0}
                                  max={t.maxScore}
                                  aria-label={`${clo.code} points of ${t.name}`}
                                  defaultValue={t.clos.find((l) => l.cloId === clo.id)?.points}
                                  className={cellInput}
                                />
                              </div>
                            ) : (
                              <span className="text-center text-xs text-neutral-400">&mdash;</span>
                            )}
                            <AutoSubmitInput
                              name="maxScore"
                              type="number"
                              min={1}
                              defaultValue={t.maxScore}
                              className={cellInput}
                            />
                            <AutoSubmitSelect
                              name="week"
                              defaultValue={t.learningPlanEntryId ?? ""}
                              className={cellInput}
                            >
                              <option value="">No week</option>
                              {weekOptions}
                            </AutoSubmitSelect>
                            <DeleteButton
                              title="Delete task"
                              formAction={deleteAssessmentTask.bind(
                                null,
                                programId,
                                courseId,
                                t.id,
                              )}
                            />
                          </form>
                          </div>
                        ))}
                        {sharedIn.map((t) => {
                          const link = t.clos?.find((l) => l.cloId === clo.id);
                          if (!link) return null;
                          const week = weeks.find((w) => w.id === t.learningPlanEntryId);
                          return (
                            <form
                              key={JSON.stringify([t.id, t.maxScore, t.clos])}
                              action={updateTaskShare.bind(null, programId, courseId, t.id, clo.id)}
                              className="grid grid-cols-[1fr_5rem_5rem_5rem_7rem_2rem] items-center gap-2"
                            >
                              <span className="text-sm">
                                {t.name}
                                <span className="ml-1 text-xs text-neutral-500">(shared)</span>
                              </span>
                              <WeightInput
                                name="weight"
                                defaultValue={link.weight}
                                max={100 - (total - link.weight)}
                                label={t.name}
                                autoSubmit
                                className={cellInput}
                              />
                              <AutoSubmitInput
                                name="points"
                                type="number"
                                min={0}
                                max={t.maxScore}
                                aria-label={`${clo.code} points of ${t.name}`}
                                defaultValue={link.points}
                                className={cellInput}
                              />
                              <span className="text-sm text-neutral-500">{t.maxScore}</span>
                              <span className="text-xs text-neutral-500">{week?.weekLabel ?? "No week"}</span>
                              <span />
                            </form>
                          );
                        })}
                      </div>
                    )}
                    {(tasks.length > 0 || sharedIn.length > 0) && total !== 100 && (
                      <p className="text-xs text-amber-600 dark:text-amber-400">
                        {clo.code} tasks total {total}% (should be 100%).
                      </p>
                    )}

                    <form
                      action={addAssessmentTask.bind(
                        null,
                        programId,
                        courseId,
                        offering.id,
                      )}
                      className="grid grid-cols-[1fr_5rem_5rem_7rem_auto] items-end gap-2"
                    >
                      <input type="hidden" name="cloId" value={clo.id} />
                      <label className="text-xs">
                        New task
                        {/* Pick a type from the list, or type any other name. */}
                        <input
                          name="name"
                          required
                          list="assessment-types"
                          autoComplete="off"
                          placeholder="Select or type"
                          className={cellInput}
                        />
                      </label>
                      <label className="text-xs">
                        Weight (%)
                        <WeightInput
                          name="weight"
                          defaultValue={0}
                          max={100 - total}
                          label={clo.code}
                          className={cellInput}
                        />
                      </label>
                      <label className="text-xs">
                        Max score
                        <input
                          name="maxScore"
                          type="number"
                          min={1}
                          defaultValue={100}
                          className={cellInput}
                        />
                      </label>
                      <label className="text-xs">
                        Week
                        <select name="week" defaultValue="" className={cellInput}>
                          <option value="">No week</option>
                          {weekOptions}
                        </select>
                      </label>
                      <button
                        type="submit"
                        className="rounded-md border border-neutral-300 px-3 py-1 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                      >
                        Add task
                      </button>
                      {blueprint.clos.length > 1 && (
                        <div className="col-span-full flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
                          <span>Also counts toward:</span>
                          {blueprint.clos
                            .filter((o) => o.clo.id !== clo.id)
                            .map((o) => (
                              <label key={o.clo.id} className="flex items-center gap-1">
                                <input type="checkbox" name={`also:${o.clo.id}`} />
                                {o.clo.code}
                              </label>
                            ))}
                          <span>(points split evenly; adjust in each row)</span>
                        </div>
                      )}
                    </form>
                  </div>
                );
              })}

              {unassigned.length > 0 && (
                <div className="space-y-2 rounded-md border border-amber-300 p-3 dark:border-amber-800">
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    Counted assessments without a CLO. Pick a CLO so they feed
                    its score; until then they appear as uncounted columns in
                    the grading sheet.
                  </p>
                  {unassigned.map((t) => (
                    <form
                      key={t.id}
                      action={setAssessmentClo.bind(null, programId, courseId, t.id)}
                      className="flex items-center gap-2 text-sm"
                    >
                      <span className="min-w-32">{t.name}</span>
                      <AutoSubmitSelect name="cloId" defaultValue="" className={cellInput}>
                        <option value="">No CLO</option>
                        {blueprint.clos.map(({ clo }) => (
                          <option key={clo.id} value={clo.id}>
                            {clo.code}
                          </option>
                        ))}
                      </AutoSubmitSelect>
                    </form>
                  ))}
                </div>
              )}
              {excluded.length > 0 && (
                <p className="text-xs text-neutral-500">
                  Not counted toward CLO computation:{" "}
                  {excluded.map((t) => t.name).join(", ")}
                </p>
              )}
            </>
          )}
        </div>
      </details>
  );
}

// Syllabus details and the exports for one offering.
export async function SyllabusPanel({
  programId,
  courseId,
  offering,
}: {
  programId: string;
  courseId: string;
  offering: CourseOffering;
}) {
  const blueprint = await apiFetch<OfferingBlueprint>(
    `/course-offerings/${offering.id}/blueprint`,
  );
  const references = (offering.references ?? "")
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter(Boolean);
  const academicTerms = await apiFetch<AcademicTerm[]>("/academic-terms");
  // A.Y. / semester start from what was saved for this syllabus, else from
  // the syllabus's own academic term.
  const saved = /^(\d{4}\s*-\s*\d{4})\s*,\s*(.+)$/.exec(
    offering.syllabusTerm ?? "",
  );
  const ownAy = `${offering.academicTerm.schoolYearStart} - ${offering.academicTerm.schoolYearEnd}`;
  const currentAy = saved?.[1] ?? ownAy;
  const currentSemester =
    saved?.[2] ?? SEMESTER_NAMES[offering.academicTerm.semester];
  const ayOptions = [
    ...new Set([
      ...academicTerms.map((t) => `${t.schoolYearStart} - ${t.schoolYearEnd}`),
      ownAy,
      currentAy,
    ]),
  ].sort();
  const modalityOptions =
    offering.modality && !MODALITIES.includes(offering.modality)
      ? [...MODALITIES, offering.modality]
      : MODALITIES;
  const base = `/programs/${programId}/courses/${courseId}/learning-plan/export?offeringId=${offering.id}`;

  return (
    <div className="space-y-4 rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-medium">Syllabus &amp; grading sheet</h3>
        <div className="flex flex-wrap gap-2">
          <a href={`${base}&kind=syllabus&format=pdf`} className={exportLink}>
            Syllabus PDF
          </a>
          <a
            href={`${base}&kind=grading-sheet&format=xlsx`}
            className={exportLink}
          >
            Grading sheet (.xlsx)
          </a>
        </div>
      </div>

      <details className="rounded-md border border-neutral-200 dark:border-neutral-800">
        <summary className="cursor-pointer select-none px-3 py-2 text-sm font-medium">
          Syllabus details
        </summary>
        <form
          action={updateOfferingSyllabusDetails.bind(
            null,
            programId,
            courseId,
            offering.id,
          )}
          className="grid gap-3 border-t border-neutral-200 p-3 sm:grid-cols-4 dark:border-neutral-800"
        >
          <div className="sm:col-span-4">
            <p className="text-xs text-neutral-500">
              Course code, title, credits, description and prerequisites come
              from the course settings and can&apos;t be changed here.
            </p>
            <dl className="mt-2 grid gap-x-4 gap-y-2 rounded-md bg-neutral-50 p-3 text-sm sm:grid-cols-4 dark:bg-neutral-900">
              <div>
                <dt className="text-xs text-neutral-500">Course code</dt>
                <dd>{offering.course?.code ?? "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-neutral-500">Course title</dt>
                <dd>{offering.course?.title ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-neutral-500">Credits (units)</dt>
                <dd>{offering.course?.credits ?? "—"}</dd>
              </div>
              <div className="sm:col-span-4">
                <dt className="text-xs text-neutral-500">Course description</dt>
                <dd className="whitespace-pre-line">
                  {offering.course?.description || "—"}
                </dd>
              </div>
              <div className="sm:col-span-4">
                <dt className="text-xs text-neutral-500">
                  Pre-requisite / co-requisite
                </dt>
                <dd>
                  {[offering.course?.prerequisites, offering.course?.prerequisiteRemarks]
                    .filter(Boolean)
                    .join("; ") || "None"}
                </dd>
              </div>
            </dl>
          </div>
          <label className="text-sm">
            A.Y.
            <select
              name="syllabusAy"
              defaultValue={currentAy}
              className={input}
            >
              {ayOptions.map((ay) => (
                <option key={ay} value={ay}>
                  {ay}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Semester
            <select
              name="syllabusSemester"
              defaultValue={currentSemester}
              className={input}
            >
              {SEMESTER_OPTIONS.map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm sm:col-span-2">
            Modality
            <select
              name="modality"
              defaultValue={offering.modality ?? ""}
              className={input}
            >
              <option value="">Select&hellip;</option>
              {modalityOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Population (students)
            <input
              name="population"
              type="number"
              min={0}
              defaultValue={offering.population ?? ""}
              className={input}
            />
          </label>
          <label className="text-sm">
            Coursework weight (%)
            <input
              name="courseworkWeight"
              type="number"
              min={0}
              max={100}
              defaultValue={offering.courseworkWeight}
              className={input}
            />
          </label>
          <label className="text-sm sm:col-span-4">
            Classroom policies
            <textarea
              name="classroomPolicies"
              rows={2}
              defaultValue={offering.classroomPolicies ?? ""}
              placeholder="Leave blank to refer to the Student's Handbook"
              className={input}
            />
          </label>
          <label className="text-sm sm:col-span-4">
            Assessment blueprint note
            <textarea
              name="blueprintNote"
              rows={2}
              defaultValue={offering.blueprintNote ?? ""}
              placeholder="Leave blank for the standard note under the blueprint table"
              className={input}
            />
          </label>
          <label className="text-sm sm:col-span-4">
            Grading system note
            <textarea
              name="gradingNote"
              rows={2}
              defaultValue={offering.gradingNote ?? ""}
              placeholder="Leave blank for the standard note under the grading scheme"
              className={input}
            />
          </label>
          <div className="sm:col-span-4">
            <button
              type="submit"
              className="rounded-md bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
            >
              Save details
            </button>
          </div>
        </form>
      </details>

      <details className="rounded-md border border-neutral-200 dark:border-neutral-800">
        <summary className="cursor-pointer select-none px-3 py-2 text-sm font-medium">
          Textbooks / references ({references.length})
        </summary>
        <div className="border-t border-neutral-200 p-3 dark:border-neutral-800">
          <ReferencesList
            key={references.join("\n")}
            programId={programId}
            courseId={courseId}
            offeringId={offering.id}
            initial={references}
          />
        </div>
      </details>

      <details className="rounded-md border border-neutral-200 dark:border-neutral-800">
        <summary className="cursor-pointer select-none px-3 py-2 text-sm font-medium">
          Signatories
        </summary>
        <UserNames />
        <form
          action={updateOfferingSignatories.bind(
            null,
            programId,
            courseId,
            offering.id,
          )}
          className="grid gap-3 border-t border-neutral-200 p-3 sm:grid-cols-3 dark:border-neutral-800"
        >
          <label className="text-sm">
            Prepared by
            <input
              name="preparedBy"
              list={USER_NAMES_LIST}
              autoComplete="off"
              defaultValue={offering.preparedBy ?? ""}
              placeholder={offering.instructorName ?? ""}
              className={input}
            />
          </label>
          <label className="text-sm">
            Reviewed by
            <input
              name="reviewedBy"
              list={USER_NAMES_LIST}
              autoComplete="off"
              defaultValue={offering.reviewedBy ?? ""}
              className={input}
            />
          </label>
          <label className="text-sm">
            Approved by
            <input
              name="approvedBy"
              list={USER_NAMES_LIST}
              autoComplete="off"
              defaultValue={offering.approvedBy ?? ""}
              className={input}
            />
          </label>
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="rounded-md bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
            >
              Save signatories
            </button>
          </div>
        </form>
      </details>

      <details className="rounded-md border border-neutral-200 dark:border-neutral-800">
        <summary className="cursor-pointer select-none px-3 py-2 text-sm font-medium">
          Grading scale{blueprint.customGradeScale ? " (customised)" : ""}
        </summary>
        <div className="space-y-3 border-t border-neutral-200 p-3 dark:border-neutral-800">
          <form
            action={saveGradeScale.bind(null, programId, courseId, offering.id)}
            className="space-y-2"
          >
            <div className="grid grid-cols-[6rem_6rem_6rem] gap-2 text-xs text-neutral-500">
              <span>Minimum rate (%)</span>
              <span>Up to</span>
              <span>Grade</span>
            </div>
            {[...blueprint.gradeScale]
              .sort((a, b) => b.min - a.min)
              .concat([{ min: NaN, max: "", grade: "" }])
              .map((band, i) => (
                <div key={i} className="grid grid-cols-[6rem_6rem_6rem] gap-2">
                  <input
                    name="min"
                    type="number"
                    step="0.01"
                    defaultValue={Number.isNaN(band.min) ? "" : band.min}
                    className={cellInput}
                  />
                  <input name="max" defaultValue={band.max} className={cellInput} />
                  <input name="grade" defaultValue={band.grade} className={cellInput} />
                </div>
              ))}
            <p className="text-xs text-neutral-500">
              Rows with an empty minimum or grade are dropped. The last row is a
              spare for adding a band.
            </p>
            <button
              type="submit"
              className="rounded-md bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
            >
              Save scale
            </button>
          </form>
          {blueprint.customGradeScale && (
            <form action={resetGradeScale.bind(null, programId, courseId, offering.id)}>
              <button type="submit" className={exportLink}>
                Reset to the default scale
              </button>
            </form>
          )}
        </div>
      </details>
    </div>
  );
}
