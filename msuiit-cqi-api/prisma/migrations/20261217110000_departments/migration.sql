-- CreateTable
CREATE TABLE "departments" (
    "id" TEXT NOT NULL,
    "college_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "departments_college_id_code_key" ON "departments"("college_id", "code");

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_college_id_fkey" FOREIGN KEY ("college_id") REFERENCES "colleges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The profile now picks a college and department instead of typing them.
ALTER TABLE "users" DROP COLUMN "college",
DROP COLUMN "department",
ADD COLUMN "college_id" TEXT,
ADD COLUMN "department_id" TEXT;

ALTER TABLE "users" ADD CONSTRAINT "users_college_id_fkey" FOREIGN KEY ("college_id") REFERENCES "colleges"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "users" ADD CONSTRAINT "users_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Starting data: the College of Computer Studies and its departments.
INSERT INTO "colleges" ("id", "code", "name", "created_at", "updated_at")
VALUES (gen_random_uuid()::text, 'CCS', 'College of Computer Studies', now(), now())
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "departments" ("id", "college_id", "code", "name")
SELECT gen_random_uuid()::text, c."id", d."code", d."name"
FROM "colleges" c,
     (VALUES ('CS', 'Computer Science'),
             ('IT', 'Information Technology'),
             ('IS', 'Information Systems'),
             ('CA', 'Computer Applications')) AS d("code", "name")
WHERE c."code" = 'CCS'
ON CONFLICT ("college_id", "code") DO NOTHING;
