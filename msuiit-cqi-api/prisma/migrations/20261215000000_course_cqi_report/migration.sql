-- AlterTable
ALTER TABLE "programs" ADD COLUMN     "department" TEXT;

-- AlterTable
ALTER TABLE "offering_clos" ADD COLUMN     "benchmark_score" INTEGER NOT NULL DEFAULT 70,
ADD COLUMN     "target_percentage" INTEGER NOT NULL DEFAULT 75;

-- CreateTable
CREATE TABLE "course_cqi_reports" (
    "id" TEXT NOT NULL,
    "course_offering_id" TEXT NOT NULL,
    "cycle" TEXT NOT NULL DEFAULT 'FIRST',
    "culminating_outcome" TEXT,
    "success_factors" TEXT,
    "expectations_met" TEXT,
    "adjustments" TEXT,
    "resources" TEXT,
    "previous_results" TEXT,
    "prepared_by" TEXT,
    "endorsed_by" TEXT,
    "approved_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_cqi_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cqi_actions" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "action_taken" TEXT,
    "issue" TEXT,
    "suggestion" TEXT,
    "outcomes" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "cqi_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_cqi_reports" (
    "id" TEXT NOT NULL,
    "program_id" TEXT NOT NULL,
    "start_year" INTEGER NOT NULL,
    "end_year" INTEGER NOT NULL,
    "cycle" TEXT NOT NULL DEFAULT 'FIRST',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_cqi_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "course_cqi_reports_course_offering_id_key" ON "course_cqi_reports"("course_offering_id");

-- CreateIndex
CREATE UNIQUE INDEX "program_cqi_reports_program_id_start_year_end_year_key" ON "program_cqi_reports"("program_id", "start_year", "end_year");

-- AddForeignKey
ALTER TABLE "course_cqi_reports" ADD CONSTRAINT "course_cqi_reports_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offerings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cqi_actions" ADD CONSTRAINT "cqi_actions_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "course_cqi_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_cqi_reports" ADD CONSTRAINT "program_cqi_reports_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

