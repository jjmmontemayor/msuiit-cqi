-- AlterTable
ALTER TABLE "program_cqi_reports" ADD COLUMN     "approved_by" TEXT,
ADD COLUMN     "approved_date" TEXT,
ADD COLUMN     "assessment_revisions" TEXT,
ADD COLUMN     "previous_changes" TEXT,
ADD COLUMN     "reviewed_by" TEXT,
ADD COLUMN     "reviewed_date" TEXT,
ADD COLUMN     "submitted_by" TEXT,
ADD COLUMN     "submitted_date" TEXT;

-- CreateTable
CREATE TABLE "program_cqi_outcomes" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "plo_id" TEXT NOT NULL,
    "analysis" TEXT,
    "recommendation" TEXT,

    CONSTRAINT "program_cqi_outcomes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "program_cqi_outcomes_report_id_plo_id_key" ON "program_cqi_outcomes"("report_id", "plo_id");

-- AddForeignKey
ALTER TABLE "program_cqi_outcomes" ADD CONSTRAINT "program_cqi_outcomes_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "program_cqi_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_cqi_outcomes" ADD CONSTRAINT "program_cqi_outcomes_plo_id_fkey" FOREIGN KEY ("plo_id") REFERENCES "plos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

