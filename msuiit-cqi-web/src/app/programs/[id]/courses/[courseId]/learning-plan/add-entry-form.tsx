import type { Clo } from "@/lib/api";
import { createLearningPlanEntry } from "@/app/actions";
import { EntryForm } from "@/app/programs/[id]/courses/[courseId]/learning-plan/entry-form";

export function AddEntryForm({
  programId,
  courseId,
  offeringId,
  clos,
  weeks,
  usedWeeks,
}: {
  programId: string;
  courseId: string;
  offeringId: string;
  clos: Clo[];
  weeks?: number | null;
  usedWeeks: number;
}) {
  return (
    <div>
      <EntryForm
        className="mt-3"
        action={createLearningPlanEntry.bind(
          null,
          programId,
          courseId,
          offeringId,
        )}
        clos={clos}
        weeks={weeks}
        usedWeeks={usedWeeks}
        title="Add week entry"
        submitLabel="Add Entry"
      />
      <p className="mt-1 text-xs text-neutral-500">
        Assessments are added per week from the table once the entry exists.
      </p>
    </div>
  );
}
