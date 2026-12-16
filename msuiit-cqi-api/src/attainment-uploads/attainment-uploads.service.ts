import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  parseAttainmentSheet,
  readSheetRows,
  SheetFormatError,
  type ParsedSheet,
} from './sheet.parser';
import { PrismaService } from '../prisma/prisma.service';
import { UploadAttainmentSheetDto } from './dto/upload-attainment-sheet.dto';

// "Last, First" (as the grading sheet writes it) or "First Middle Last".
function splitName(fullName: string): { firstName: string; lastName: string } {
  const [last, ...rest] = fullName.split(',');
  if (rest.length > 0) {
    return { firstName: rest.join(',').trim(), lastName: last.trim() };
  }
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: parts[0] };
  }
  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1],
  };
}

function readSheet(file: Express.Multer.File): ParsedSheet {
  try {
    return parseAttainmentSheet(readSheetRows(file.buffer));
  } catch (err) {
    throw new BadRequestException(
      err instanceof SheetFormatError
        ? err.message
        : 'Could not read the uploaded file as a spreadsheet.',
    );
  }
}

export interface AttainmentUploadResult {
  coursesMatched: string[];
  coursesSkipped: string[];
  studentsCreated: number;
  studentsExistingInProgram: number;
  studentsExistingOutOfProgram: number;
  enrollmentsRecorded: number;
  attainmentsRecorded: number;
  attainmentsSkippedNoClo: number;
}

@Injectable()
export class AttainmentUploadsService {
  constructor(private readonly prisma: PrismaService) {}

  async upload(
    file: Express.Multer.File,
    dto: UploadAttainmentSheetDto,
  ): Promise<AttainmentUploadResult> {
    if (!file) {
      throw new BadRequestException('No file uploaded.');
    }
    const sheet = readSheet(file);

    return this.prisma.$transaction(
      async (tx) => {
        // The chosen syllabus, if any; otherwise a term to file the sheet under.
        const target = dto.offeringId
          ? await tx.courseOffering.findUnique({
              where: { id: dto.offeringId },
              include: { course: true },
            })
          : null;
        if (dto.offeringId && !target) {
          throw new BadRequestException('That syllabus no longer exists.');
        }
        if (!target && sheet.layout !== 'workbook') {
          throw new BadRequestException(
            'Choose the syllabus these scores belong to.',
          );
        }
        if (
          target &&
          sheet.titleCourseCode &&
          sheet.titleCourseCode !== target.course.code
        ) {
          throw new BadRequestException(
            `This grading sheet is for ${sheet.titleCourseCode}, not ${target.course.code}.`,
          );
        }
        if (
          target &&
          sheet.layout === 'workbook' &&
          !sheet.courseCodes.includes(target.course.code)
        ) {
          throw new BadRequestException(
            `The sheet has no columns for ${target.course.code}.`,
          );
        }

        // Courses are matched against existing ones, never created by upload.
        const matchedCourses = target
          ? [target.course]
          : await tx.course.findMany({
              where: { code: { in: sheet.courseCodes } },
            });
        const courseByCode = new Map(matchedCourses.map((c) => [c.code, c]));
        const skippedCourseCodes = target
          ? []
          : sheet.courseCodes.filter((code) => !courseByCode.has(code));

        const offeringByCourseId = new Map<string, string>();
        if (target) {
          offeringByCourseId.set(target.courseId, target.id);
        } else {
          const academicTermId = await this.findTerm(tx, dto);
          const section = dto.section || 'Upload';
          for (const course of matchedCourses) {
            const offering = await tx.courseOffering.upsert({
              where: {
                courseId_academicTermId_section: {
                  courseId: course.id,
                  academicTermId,
                  section,
                },
              },
              update: {},
              create: { courseId: course.id, academicTermId, section },
            });
            offeringByCourseId.set(course.id, offering.id);
          }
        }

        // CLOs per (course, code, cohort): the cohort's curriculum version if
        // it has the CLO, else the most recently created version's.
        const cloCache = new Map<string, { id: string } | null>();
        async function resolveClo(
          courseId: string,
          code: string,
          cohortId: string | null,
        ) {
          const cacheKey = `${courseId}::${code}::${cohortId ?? ''}`;
          if (cloCache.has(cacheKey)) return cloCache.get(cacheKey)!;

          let clo: { id: string } | null = null;
          if (cohortId) {
            const cohort = await tx.cohort.findUnique({
              where: { id: cohortId },
            });
            if (cohort?.curriculumVersionId) {
              clo = await tx.clo.findUnique({
                where: {
                  courseId_code_curriculumVersionId: {
                    courseId,
                    code,
                    curriculumVersionId: cohort.curriculumVersionId,
                  },
                },
              });
            }
          }
          clo ??= await tx.clo.findFirst({
            where: { courseId, code },
            orderBy: { curriculumVersion: { createdAt: 'desc' } },
          });
          cloCache.set(cacheKey, clo);
          return clo;
        }

        const result: AttainmentUploadResult = {
          coursesMatched: matchedCourses.map((c) => c.code),
          coursesSkipped: skippedCourseCodes,
          studentsCreated: 0,
          studentsExistingInProgram: 0,
          studentsExistingOutOfProgram: 0,
          enrollmentsRecorded: 0,
          attainmentsRecorded: 0,
          attainmentsSkippedNoClo: 0,
        };

        for (const row of sheet.rows) {
          const { studentNumber } = row;
          let student = await tx.student.findUnique({
            where: { studentNumber },
          });
          if (!student) {
            student = await tx.student.create({
              data: {
                studentNumber,
                ...splitName(row.name || studentNumber),
                programId: dto.programId,
                cohortId: null,
              },
            });
            result.studentsCreated += 1;
          } else if (student.programId === dto.programId && student.cohortId) {
            result.studentsExistingInProgram += 1;
          } else {
            result.studentsExistingOutOfProgram += 1;
          }

          const enrolled = new Map<string, string>();
          for (const { courseCode, cloCode, score } of row.scores) {
            const course = target
              ? courseCode === null || courseCode === target.course.code
                ? target.course
                : undefined
              : courseByCode.get(courseCode!);
            if (!course) continue;

            let enrollmentId = enrolled.get(course.id);
            if (!enrollmentId) {
              const offeringId = offeringByCourseId.get(course.id)!;
              const enrollment = await tx.enrollment.upsert({
                where: {
                  studentId_courseOfferingId: {
                    studentId: student.id,
                    courseOfferingId: offeringId,
                  },
                },
                update: {},
                create: { studentId: student.id, courseOfferingId: offeringId },
              });
              enrollmentId = enrollment.id;
              enrolled.set(course.id, enrollmentId);
              result.enrollmentsRecorded += 1;
            }

            const clo = await resolveClo(course.id, cloCode, student.cohortId);
            if (!clo) {
              result.attainmentsSkippedNoClo += 1;
              continue;
            }
            await tx.cloAttainment.upsert({
              where: {
                enrollmentId_cloId: { enrollmentId, cloId: clo.id },
              },
              update: { score },
              create: { enrollmentId, cloId: clo.id, score },
            });
            result.attainmentsRecorded += 1;
          }
        }

        return result;
      },
      // Large class lists take longer than Prisma's 5 second default.
      { timeout: 120_000 },
    );
  }

  // A lookup against terms an admin has already set up, never a create.
  private async findTerm(
    tx: Prisma.TransactionClient,
    dto: UploadAttainmentSheetDto,
  ): Promise<string> {
    if (dto.academicTermId) return dto.academicTermId;
    const { schoolYearStart, schoolYearEnd, semester } = dto;
    if (schoolYearStart == null || schoolYearEnd == null || !semester) {
      throw new BadRequestException('Select an academic year and semester.');
    }
    const term = await tx.academicTerm.findUnique({
      where: {
        schoolYearStart_schoolYearEnd_semester: {
          schoolYearStart,
          schoolYearEnd,
          semester,
        },
      },
    });
    if (!term) {
      throw new BadRequestException(
        `No academic term found for ${schoolYearStart}-${schoolYearEnd} ${semester} — ask an admin to add it first.`,
      );
    }
    return term.id;
  }
}
