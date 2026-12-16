import { ForbiddenException, Injectable } from '@nestjs/common';
import { ProgramRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Kind } from './access';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  isAdmin: boolean;
  passwordIsTemporary?: boolean;
  programRoles: { programId: string; role: ProgramRole }[];
}

export const NO_ACCESS = 'Your account does not have access to do that.';

// The programs a list should be limited to; undefined means no limit.
export function visiblePrograms(user: AuthUser) {
  return user.isAdmin ? undefined : user.programRoles.map((r) => r.programId);
}

@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  has(user: AuthUser, roles: ProgramRole[], programIds?: string[]) {
    return (
      user.isAdmin ||
      user.programRoles.some(
        (r) =>
          roles.includes(r.role) &&
          (!programIds || programIds.includes(r.programId)),
      )
    );
  }

  // Every referenced record must be in a program where the user has one of the
  // roles. Records that belong to no program (an unlinked course) do not count
  // for or against, but at least one record has to qualify.
  async require(
    user: AuthUser,
    roles: ProgramRole[],
    refs: [Kind, string | undefined][],
  ) {
    if (user.isAdmin) return;
    let qualified = false;
    for (const [kind, id] of refs) {
      if (!id) continue;
      const programIds = await this.programsOf(kind, id);
      if (programIds.length === 0) continue;
      if (!this.has(user, roles, programIds)) {
        throw new ForbiddenException(NO_ACCESS);
      }
      qualified = true;
    }
    if (!qualified) throw new ForbiddenException(NO_ACCESS);
  }

  async programsOf(kind: Kind, id: string): Promise<string[]> {
    const where = { id };
    const one = (programId?: string | null) => (programId ? [programId] : []);
    const db = this.prisma;

    switch (kind) {
      case 'program': {
        const p = await db.program.findFirst({
          where: { OR: [{ id }, { code: id }] },
          select: { id: true },
        });
        return one(p?.id);
      }
      case 'course': {
        const [links, clos] = await Promise.all([
          db.curriculumCourse.findMany({
            where: { courseId: id },
            select: { programId: true },
          }),
          db.clo.findMany({
            where: { courseId: id },
            select: { curriculumVersion: { select: { programId: true } } },
          }),
        ]);
        return [
          ...new Set([
            ...links.map((l) => l.programId),
            ...clos.map((c) => c.curriculumVersion.programId),
          ]),
        ];
      }
      case 'offering': {
        const o = await db.courseOffering.findUnique({
          where,
          select: { courseId: true },
        });
        return o ? this.programsOf('course', o.courseId) : [];
      }
      case 'clo': {
        const c = await db.clo.findUnique({
          where,
          select: { curriculumVersion: { select: { programId: true } } },
        });
        return one(c?.curriculumVersion.programId);
      }
      case 'plo':
        return one((await db.plo.findUnique({ where }))?.programId);
      case 'pi': {
        const pi = await db.performanceIndicator.findUnique({
          where,
          select: { plo: { select: { programId: true } } },
        });
        return one(pi?.plo.programId);
      }
      case 'cohort':
        return one((await db.cohort.findUnique({ where }))?.programId);
      case 'student':
        return one((await db.student.findUnique({ where }))?.programId);
      case 'faculty':
        return one((await db.faculty.findUnique({ where }))?.programId);
      case 'curriculumVersion':
        return one(
          (await db.curriculumVersion.findUnique({ where }))?.programId,
        );
      case 'curriculumCourse':
        return one(
          (await db.curriculumCourse.findUnique({ where }))?.programId,
        );
      case 'mappingLevel':
        return one((await db.mappingLevel.findUnique({ where }))?.programId);
      case 'cohortAdviser': {
        const a = await db.cohortAdviser.findUnique({ where });
        return a ? this.programsOf('cohort', a.cohortId) : [];
      }
      case 'enrollment': {
        const e = await db.enrollment.findUnique({ where });
        return e ? this.programsOf('student', e.studentId) : [];
      }
      case 'attainment': {
        const a = await db.cloAttainment.findUnique({ where });
        return a ? this.programsOf('enrollment', a.enrollmentId) : [];
      }
      case 'mapping': {
        const m = await db.cloPloMapping.findUnique({ where });
        return m ? this.programsOf('plo', m.ploId) : [];
      }
      case 'cloPiMapping': {
        const m = await db.cloPiMapping.findUnique({ where });
        return m ? this.programsOf('pi', m.piId) : [];
      }
      case 'evaluation': {
        const e = await db.piEvaluation.findUnique({ where });
        return e ? this.programsOf('pi', e.piId) : [];
      }
      case 'entry': {
        const e = await db.learningPlanEntry.findUnique({ where });
        return e ? this.programsOf('offering', e.courseOfferingId) : [];
      }
      case 'task': {
        const t = await db.assessmentTask.findUnique({ where });
        return t ? this.programsOf('offering', t.courseOfferingId) : [];
      }
      case 'survey': {
        const s = await db.courseSurvey.findUnique({ where });
        return s ? this.programsOf('offering', s.courseOfferingId) : [];
      }
    }
  }
}
