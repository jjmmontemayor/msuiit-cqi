CREATE TYPE "FeedbackKind" AS ENUM ('BUG', 'FEATURE');
CREATE TYPE "FeedbackStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'DONE', 'WONT_FIX');

CREATE TABLE "feedback" (
  "id" TEXT NOT NULL,
  "kind" "FeedbackKind" NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "page_url" TEXT,
  "user_id" TEXT NOT NULL,
  "user_name" TEXT NOT NULL,
  "user_email" TEXT NOT NULL,
  "status" "FeedbackStatus" NOT NULL DEFAULT 'OPEN',
  "admin_note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "feedback_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "feedback_files" (
  "id" TEXT NOT NULL,
  "feedback_id" TEXT NOT NULL,
  "file_name" TEXT NOT NULL,
  "mime_type" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "data" BYTEA NOT NULL,
  CONSTRAINT "feedback_files_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "feedback_files" ADD CONSTRAINT "feedback_files_feedback_id_fkey"
  FOREIGN KEY ("feedback_id") REFERENCES "feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;
