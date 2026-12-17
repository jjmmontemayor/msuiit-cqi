-- Who last changed each program's setup (shown on the admin dashboard).
CREATE TABLE "program_activity" (
    "program_id" TEXT NOT NULL,
    "user_id" TEXT,
    "user_name" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "program_activity_pkey" PRIMARY KEY ("program_id")
);

ALTER TABLE "program_activity" ADD CONSTRAINT "program_activity_program_id_fkey"
  FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
