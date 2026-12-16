import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

const allOf = (conditions: Prisma.Sql[]) =>
  conditions.length > 0
    ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
    : Prisma.empty;

// Never an empty list: 'IN ()' is not valid SQL.
const anyOf = (ids: string[]) => Prisma.join(ids.length ? ids : ['']);

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  // `programIds`, when given, limits the rows to those programs' courses.
  async cloAttainmentByCourse(courseId?: string, programIds?: string[]) {
    const conditions: Prisma.Sql[] = [];
    if (courseId) conditions.push(Prisma.sql`course_id = ${courseId}`);
    if (programIds) {
      conditions.push(Prisma.sql`course_id IN (
        SELECT course_id FROM curriculum_courses
        WHERE program_id IN (${anyOf(programIds)}))`);
    }
    return this.prisma.$queryRaw(
      Prisma.sql`SELECT * FROM v_clo_attainment_by_course ${allOf(conditions)} ORDER BY course_code, clo_code`,
    );
  }

  ploAttainmentByCourse(params: { courseId?: string; cohortId?: string }) {
    const conditions: Prisma.Sql[] = [];
    if (params.courseId) {
      conditions.push(Prisma.sql`course_id = ${params.courseId}`);
    }
    if (params.cohortId) {
      conditions.push(Prisma.sql`cohort_id = ${params.cohortId}`);
    }
    const where =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    return this.prisma.$queryRaw(
      Prisma.sql`SELECT * FROM v_plo_attainment_by_course ${where} ORDER BY course_code, plo_code`,
    );
  }

  ploAttainmentByStudent(studentId?: string, programIds?: string[]) {
    const conditions: Prisma.Sql[] = [];
    if (studentId) conditions.push(Prisma.sql`student_id = ${studentId}`);
    if (programIds) {
      conditions.push(Prisma.sql`student_id IN (
        SELECT id FROM students WHERE program_id IN (${anyOf(programIds)}))`);
    }
    return this.prisma.$queryRaw(
      Prisma.sql`SELECT * FROM v_plo_attainment_by_student ${allOf(conditions)} ORDER BY student_number, plo_code`,
    );
  }

  cloAttainmentByStudent(studentId: string) {
    return this.prisma.$queryRaw(
      Prisma.sql`
        SELECT
            c.id            AS course_id,
            c.code          AS course_code,
            clo.id          AS clo_id,
            clo.code        AS clo_code,
            ca.score        AS score
        FROM clo_attainments ca
        JOIN clos clo             ON clo.id = ca.clo_id
        JOIN enrollments e        ON e.id = ca.enrollment_id
        JOIN course_offerings co  ON co.id = e.course_offering_id
        JOIN courses c            ON c.id = co.course_id
        WHERE e.student_id = ${studentId}
        ORDER BY c.code, clo.code
      `,
    );
  }

  // Flat student x course x CLO x score rows for the "CLO Attainments" matrix
  // view -- deliberately keyed by clo_code (not clo_id) since CLOs are
  // cohort-versioned: the same CLO "slot" in a course can be a different row
  // per batch, and the matrix needs to line student scores up in the same
  // column regardless of which cohort's CLO row they were recorded against.
  cloAttainmentMatrix(params: { programId?: string; cohortId?: string }) {
    const conditions: Prisma.Sql[] = [];
    if (params.programId) {
      conditions.push(Prisma.sql`s.program_id = ${params.programId}`);
    }
    if (params.cohortId) {
      conditions.push(Prisma.sql`s.cohort_id = ${params.cohortId}`);
    }
    const where =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    return this.prisma.$queryRaw(
      Prisma.sql`
        SELECT
            s.id             AS student_id,
            s.student_number AS student_number,
            s.first_name     AS first_name,
            s.last_name      AS last_name,
            s.cohort_id      AS cohort_id,
            c.id             AS course_id,
            clo.code         AS clo_code,
            ca.score         AS score
        FROM clo_attainments ca
        JOIN clos clo             ON clo.id = ca.clo_id
        JOIN enrollments e        ON e.id = ca.enrollment_id
        JOIN students s           ON s.id = e.student_id
        JOIN course_offerings co  ON co.id = e.course_offering_id
        JOIN courses c            ON c.id = co.course_id
        ${where}
        ORDER BY s.student_number
      `,
    );
  }

  programPloPerformance(params: { programId?: string; cohortId?: string }) {
    const conditions: Prisma.Sql[] = [];
    if (params.programId) {
      conditions.push(Prisma.sql`program_id = ${params.programId}`);
    }
    if (params.cohortId) {
      conditions.push(Prisma.sql`cohort_id = ${params.cohortId}`);
    }
    const where =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    return this.prisma.$queryRaw(
      Prisma.sql`SELECT * FROM v_program_plo_performance ${where} ORDER BY program_id, plo_code`,
    );
  }
}
