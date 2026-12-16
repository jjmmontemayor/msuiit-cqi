ALTER TABLE "course_surveys" ADD COLUMN "open_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "last_opened_at" TIMESTAMP(3);
