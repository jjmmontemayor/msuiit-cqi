-- One reflection text instead of five answers, and when a report was first
-- saved (the order of a course's reports gives its CQI cycle).
ALTER TABLE "course_cqi_reports"
  ADD COLUMN "reflection" TEXT,
  ADD COLUMN "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "course_cqi_reports" SET "created_at" = "updated_at";

UPDATE "course_cqi_reports"
SET "reflection" = NULLIF(
  concat_ws(E'\n\n',
    NULLIF(btrim("success_factors"), ''),
    NULLIF(btrim("expectations_met"), ''),
    NULLIF(btrim("adjustments"), ''),
    NULLIF(btrim("resources"), ''),
    NULLIF(btrim("previous_results"), '')),
  '');
