-- AlterTable
ALTER TABLE "users" ADD COLUMN     "last_login_at" TIMESTAMP(3),
ADD COLUMN     "last_login_method" TEXT,
ADD COLUMN     "password_is_temporary" BOOLEAN NOT NULL DEFAULT false;
