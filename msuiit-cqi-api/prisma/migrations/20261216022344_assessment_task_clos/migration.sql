-- CreateTable
CREATE TABLE "assessment_task_clos" (
    "id" TEXT NOT NULL,
    "task_id" TEXT NOT NULL,
    "clo_id" TEXT NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,
    "weight" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "assessment_task_clos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "assessment_task_clos_clo_id_idx" ON "assessment_task_clos"("clo_id");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_task_clos_task_id_clo_id_key" ON "assessment_task_clos"("task_id", "clo_id");

-- AddForeignKey
ALTER TABLE "assessment_task_clos" ADD CONSTRAINT "assessment_task_clos_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "assessment_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_task_clos" ADD CONSTRAINT "assessment_task_clos_clo_id_fkey" FOREIGN KEY ("clo_id") REFERENCES "clos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
