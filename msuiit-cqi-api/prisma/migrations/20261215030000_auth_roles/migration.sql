ALTER TYPE "program_role" ADD VALUE IF NOT EXISTS 'STAFF' BEFORE 'VIEWER';

ALTER TABLE "users" ADD COLUMN "is_admin" BOOLEAN NOT NULL DEFAULT false;

-- Admin used to be a per-program role; it now covers the whole application.
UPDATE "users" SET "is_admin" = true
WHERE "id" IN (SELECT "user_id" FROM "user_program_roles" WHERE "role" = 'ADMIN');
