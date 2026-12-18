import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAssessmentTaskDto,
  SetAlignmentDto,
  SetTaskClosDto,
  UpdateAssessmentTaskDto,
  UpdateTaskCloDto,
  UpsertOfferingCloDto,
} from './dto/blueprint.dto';
import { spreadPoints } from './task-points';
import { syncWeekClos } from './week-clos';
import { buildGradingSheetCsv, buildGradingSheetXlsx } from './grading-sheet';
import { buildSyllabusTyp } from './syllabus.typ';
import { renderPdf } from './render-pdf';
import {
  GRADE_SCALE,
  type GradeBand,
  type SyllabusData,
} from './syllabus.types';

export interface ExportFile {
  filename: string;
  contentType: string;
  body: Buffer | string;
}

@Injectable()
export class SyllabusService {
  constructor(private readonly prisma: PrismaService) {}

  private async findOffering(id: string) {
    const offering = await this.prisma.courseOffering.findUnique({
      where: { id },
      include: { course: true, academicTerm: true },
    });
    if (!offering) {
      throw new NotFoundException(`Course offering ${id} not found`);
    }
    return offering;
  }

  // CLOs are curriculum-version scoped; the syllabus uses the course's CLOs
  // from the most recently created version that has any.
  private async currentClos(courseId: string) {
    const clos = await this.prisma.clo.findMany({
      where: { courseId },
      orderBy: [
        { curriculumVersion: { createdAt: 'desc' } },
        { displayOrder: 'asc' },
      ],
    });
    if (clos.length === 0) return [];
    const versionId = clos[0].curriculumVersionId;
    return clos.filter((c) => c.curriculumVersionId === versionId);
  }

  // PLOs of the program the CLOs belong to, with the program's default CLO-PLO levels.
  private async alignmentDefaults(
    clos: { id: string; curriculumVersionId: string }[],
  ) {
    if (clos.length === 0)
      return {
        programId: null,
        plos: [],
        defaults: {} as Record<string, string>,
      };
    const version = await this.prisma.curriculumVersion.findUnique({
      where: { id: clos[0].curriculumVersionId },
    });
    if (!version)
      return {
        programId: null,
        plos: [],
        defaults: {} as Record<string, string>,
      };
    const [plos, mappings] = await Promise.all([
      this.prisma.plo.findMany({
        where: { programId: version.programId },
        orderBy: { displayOrder: 'asc' },
      }),
      this.prisma.cloPloMapping.findMany({
        where: { cloId: { in: clos.map((c) => c.id) } },
        include: { mappingLevel: true },
      }),
    ]);
    const defaults: Record<string, string> = {};
    for (const m of mappings) {
      defaults[`${m.cloId}::${m.ploId}`] = m.mappingLevel.displayCode;
    }
    return { programId: version.programId, plos, defaults };
  }

  async setAlignment(offeringId: string, dto: SetAlignmentDto) {
    await this.findOffering(offeringId);
    const where = {
      courseOfferingId_cloId_ploId: {
        courseOfferingId: offeringId,
        cloId: dto.cloId,
        ploId: dto.ploId,
      },
    };
    if (dto.levelCode == null) {
      await this.prisma.offeringCloPlo.deleteMany({
        where: {
          courseOfferingId: offeringId,
          cloId: dto.cloId,
          ploId: dto.ploId,
        },
      });
      return { ok: true };
    }
    return this.prisma.offeringCloPlo.upsert({
      where,
      create: {
        courseOfferingId: offeringId,
        cloId: dto.cloId,
        ploId: dto.ploId,
        levelCode: dto.levelCode,
      },
      update: { levelCode: dto.levelCode },
    });
  }

  async getBlueprint(offeringId: string) {
    const offering = await this.findOffering(offeringId);
    const clos = await this.currentClos(offering.courseId);
    const [settings, tasks] = await Promise.all([
      this.prisma.offeringClo.findMany({
        where: { courseOfferingId: offeringId },
      }),
      this.prisma.assessmentTask.findMany({
        where: { courseOfferingId: offeringId },
        include: { clos: true },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      }),
    ]);
    const { programId, plos, defaults } = await this.alignmentDefaults(clos);
    const [overrides, levels] = await Promise.all([
      this.prisma.offeringCloPlo.findMany({
        where: { courseOfferingId: offeringId },
      }),
      programId
        ? this.prisma.mappingLevel.findMany({
            where: { programId },
            orderBy: { weight: 'desc' },
          })
        : Promise.resolve([]),
    ]);
    return {
      clos: clos.map((clo) => ({
        clo,
        setting: settings.find((s) => s.cloId === clo.id) ?? null,
      })),
      tasks,
      gradeScale:
        Array.isArray(offering.gradeScale) && offering.gradeScale.length > 0
          ? (offering.gradeScale as unknown as GradeBand[])
          : GRADE_SCALE,
      customGradeScale:
        Array.isArray(offering.gradeScale) && offering.gradeScale.length > 0,
      alignment: {
        plos,
        defaults,
        overrides: overrides.map((o) => ({
          cloId: o.cloId,
          ploId: o.ploId,
          levelCode: o.levelCode,
        })),
        levels: levels.map((l) => ({
          displayCode: l.displayCode,
          label: l.label,
        })),
      },
    };
  }

  async upsertOfferingClo(
    offeringId: string,
    cloId: string,
    dto: UpsertOfferingCloDto,
  ) {
    await this.findOffering(offeringId);
    return this.prisma.offeringClo.upsert({
      where: {
        courseOfferingId_cloId: { courseOfferingId: offeringId, cloId },
      },
      create: { courseOfferingId: offeringId, cloId, ...dto },
      update: dto,
    });
  }

  // What is left of a CLO's 100% once its other counted tasks are weighed,
  // including tasks of other CLOs that are shared with it.
  private async weightLeft(
    offeringId: string,
    cloId: string,
    exceptTaskId?: string,
  ) {
    const others = await this.prisma.assessmentTask.findMany({
      where: {
        courseOfferingId: offeringId,
        included: true,
        ...(exceptTaskId ? { id: { not: exceptTaskId } } : {}),
      },
      include: { clos: true },
    });
    const used = others.reduce((sum, t) => {
      if (t.clos.length === 0) return sum + (t.cloId === cloId ? t.weight : 0);
      return sum + (t.clos.find((l) => l.cloId === cloId)?.weight ?? 0);
    }, 0);
    return Math.max(100 - used, 0);
  }

  async createTask(offeringId: string, dto: CreateAssessmentTaskDto) {
    await this.findOffering(offeringId);
    const count = await this.prisma.assessmentTask.count({
      where: { courseOfferingId: offeringId },
    });
    // A weight that would take the CLO past 100% is cut back to what is left,
    // rather than the task being refused.
    const weight =
      dto.cloId && dto.weight != null && dto.included !== false
        ? Math.min(dto.weight, await this.weightLeft(offeringId, dto.cloId))
        : dto.weight;
    const task = await this.prisma.assessmentTask.create({
      data: { courseOfferingId: offeringId, displayOrder: count, ...dto, weight },
    });
    if (task.learningPlanEntryId) {
      await syncWeekClos(this.prisma, task.learningPlanEntryId, task.id);
    }
    return task;
  }

  async updateTask(taskId: string, dto: UpdateAssessmentTaskDto) {
    const task = await this.prisma.assessmentTask.findUnique({
      where: { id: taskId },
      include: { clos: true },
    });
    if (!task)
      throw new NotFoundException(`Assessment task ${taskId} not found`);
    const cloId = dto.cloId === undefined ? task.cloId : dto.cloId;
    const counted = dto.included ?? task.included;
    const weight =
      cloId && dto.weight != null && counted
        ? Math.min(
            dto.weight,
            await this.weightLeft(task.courseOfferingId, cloId, taskId),
          )
        : dto.weight;
    const [updated] = await this.prisma.$transaction([
      this.prisma.assessmentTask.update({
        where: { id: taskId },
        data: { ...dto, weight },
      }),
      // A shared task keeps its first CLO's weight on the link row too.
      ...(weight != null && cloId
        ? [
            this.prisma.assessmentTaskClo.updateMany({
              where: { taskId, cloId },
              data: { weight },
            }),
          ]
        : []),
      // A new max score is shared out in the same proportions.
      ...(dto.maxScore != null && dto.maxScore !== task.maxScore
        ? spreadPoints(
            task.clos.map((l) => l.points),
            dto.maxScore,
          ).map((points, i) =>
            this.prisma.assessmentTaskClo.update({
              where: { id: task.clos[i].id },
              data: { points },
            }),
          )
        : []),
    ]);
    // Moved to another week: take on that week's CLOs.
    if (
      dto.learningPlanEntryId &&
      dto.learningPlanEntryId !== task.learningPlanEntryId
    ) {
      await syncWeekClos(this.prisma, dto.learningPlanEntryId, taskId);
    }
    return updated;
  }

  // Edits one CLO's points and weight of a shared task. The other CLOs' points
  // move so that they still add up to the max score.
  async updateTaskClo(taskId: string, cloId: string, dto: UpdateTaskCloDto) {
    const task = await this.prisma.assessmentTask.findUnique({
      where: { id: taskId },
      include: { clos: true },
    });
    const link = task?.clos.find((l) => l.cloId === cloId);
    if (!task || !link) {
      throw new NotFoundException('This task is not shared with that CLO.');
    }
    const weight =
      dto.weight == null
        ? link.weight
        : Math.min(
            dto.weight,
            await this.weightLeft(task.courseOfferingId, cloId, taskId),
          );
    const points = Math.min(dto.points ?? link.points, task.maxScore);
    const others = task.clos.filter((l) => l.id !== link.id);
    const rest = spreadPoints(
      others.map((l) => l.points),
      task.maxScore - points,
    );
    await this.prisma.$transaction([
      this.prisma.assessmentTaskClo.update({
        where: { id: link.id },
        data: { points, weight },
      }),
      ...others.map((l, i) =>
        this.prisma.assessmentTaskClo.update({
          where: { id: l.id },
          data: { points: rest[i] },
        }),
      ),
      ...(cloId === task.cloId
        ? [
            this.prisma.assessmentTask.update({
              where: { id: taskId },
              data: { weight },
            }),
          ]
        : []),
    ]);
    return { ok: true };
  }

  // One CLO: the task is a plain one for it. Two or more: the task keeps its
  // single score and each CLO gets its points and weight. The first CLO stays
  // on the task itself so everything that reads cloId and weight still works.
  async setTaskClos(taskId: string, dto: SetTaskClosDto) {
    const task = await this.prisma.assessmentTask.findUnique({
      where: { id: taskId },
    });
    if (!task)
      throw new NotFoundException(`Assessment task ${taskId} not found`);
    const ids = dto.clos.map((c) => c.cloId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('A CLO can be listed only once.');
    }
    const offering = await this.findOffering(task.courseOfferingId);
    const valid = new Set(
      (await this.currentClos(offering.courseId)).map((c) => c.id),
    );
    if (!ids.every((id) => valid.has(id))) {
      throw new BadRequestException("Those CLOs are not this course's CLOs.");
    }
    const [first] = dto.clos;
    await this.prisma.$transaction([
      this.prisma.assessmentTaskClo.deleteMany({ where: { taskId } }),
      ...(dto.clos.length > 1
        ? [
            this.prisma.assessmentTaskClo.createMany({
              data: dto.clos.map((c) => ({ taskId, ...c })),
            }),
          ]
        : []),
      this.prisma.assessmentTask.update({
        where: { id: taskId },
        data: { cloId: first.cloId, weight: first.weight },
      }),
    ]);
    return this.prisma.assessmentTask.findUnique({
      where: { id: taskId },
      include: { clos: true },
    });
  }

  async removeTask(taskId: string) {
    const task = await this.prisma.assessmentTask.findUnique({
      where: { id: taskId },
    });
    if (!task)
      throw new NotFoundException(`Assessment task ${taskId} not found`);
    return this.prisma.assessmentTask.delete({ where: { id: taskId } });
  }

  async loadData(offeringId: string): Promise<SyllabusData> {
    const offering = await this.findOffering(offeringId);
    const clos = await this.currentClos(offering.courseId);

    const [settings, tasks, overrides, plan, align] = await Promise.all([
      this.prisma.offeringClo.findMany({
        where: { courseOfferingId: offeringId },
      }),
      this.prisma.assessmentTask.findMany({
        where: { courseOfferingId: offeringId },
        include: { clos: true },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.offeringCloPlo.findMany({
        where: { courseOfferingId: offeringId },
      }),
      this.prisma.learningPlanEntry.findMany({
        where: { courseOfferingId: offeringId },
        orderBy: { displayOrder: 'asc' },
      }),
      this.alignmentDefaults(clos),
    ]);

    const plos = align.plos;
    const mapped: Record<string, string> = { ...align.defaults };
    for (const o of overrides) {
      const key = `${o.cloId}::${o.ploId}`;
      if (o.levelCode === '') delete mapped[key];
      else mapped[key] = o.levelCode;
    }
    const scale = offering.gradeScale as GradeBand[] | null;

    return {
      course: {
        // Always inherited from the course record; per-syllabus overrides
        // are no longer supported.
        code: offering.course.code,
        title: offering.course.title,
        description: offering.course.description,
        credits: offering.course.credits,
        prerequisites:
          [offering.course.prerequisites, offering.course.prerequisiteRemarks]
            .filter(Boolean)
            .join('; ') || null,
      },
      term: {
        schoolYearStart: offering.academicTerm.schoolYearStart,
        schoolYearEnd: offering.academicTerm.schoolYearEnd,
        semester: offering.academicTerm.semester,
      },
      offering: {
        section: offering.section,
        instructorName: offering.instructorName,
        modality: offering.modality,
        population: offering.population,
        references: offering.references,
        classroomPolicies: offering.classroomPolicies,
        preparedBy: offering.preparedBy,
        reviewedBy: offering.reviewedBy,
        approvedBy: offering.approvedBy,
        courseworkWeight: offering.courseworkWeight,
      },
      termText: offering.syllabusTerm || null,
      blueprintNote: offering.blueprintNote || null,
      gradingNote: offering.gradingNote || null,
      gradeScale:
        Array.isArray(scale) && scale.length > 0 ? scale : GRADE_SCALE,
      clos: clos.map((clo) => {
        const s = settings.find((x) => x.cloId === clo.id);
        return {
          id: clo.id,
          code: clo.code,
          description: s?.description || clo.description,
          weight: s?.weight ?? 0,
          taxonomy: s?.taxonomy ?? null,
          evidenceReference: s?.evidenceReference ?? null,
        };
      }),
      tasks: tasks.map((t) => ({
        id: t.id,
        cloId: t.cloId,
        learningPlanEntryId: t.learningPlanEntryId,
        included: t.included,
        name: t.name,
        weight: t.weight,
        maxScore: t.maxScore,
        // Only when the task counts toward more than one CLO.
        clos: t.clos.map((l) => ({
          cloId: l.cloId,
          points: l.points,
          weight: l.weight,
        })),
      })),
      plos: plos.map((p) => ({
        id: p.id,
        code: p.code,
        description: p.description,
      })),
      mappings: mapped,
      plan: plan.map((e) => {
        const names = tasks
          .filter((t) => t.learningPlanEntryId === e.id)
          .map((t) => t.name);
        return {
          weekLabel: e.weekLabel,
          topics: e.topics,
          lessonOutcome: e.lessonOutcome,
          coLabels: e.coLabels,
          methodology: e.methodology,
          learningResources: e.learningResources,
          assessment: names.length > 0 ? names.join(', ') : e.assessment,
        };
      }),
    };
  }

  private fileStem(d: SyllabusData, suffix: string): string {
    return `${d.course.code}-${d.term.schoolYearStart}-${d.term.schoolYearEnd}-${suffix}`;
  }

  async exportSyllabus(
    offeringId: string,
    format: 'pdf' | 'typ',
  ): Promise<ExportFile> {
    const data = await this.loadData(offeringId);
    const typ = buildSyllabusTyp(data);
    const stem = this.fileStem(data, 'syllabus');
    if (format === 'typ') {
      return {
        filename: `${stem}.typ`,
        contentType: 'text/plain; charset=utf-8',
        body: typ,
      };
    }

    return {
      filename: `${stem}.pdf`,
      contentType: 'application/pdf',
      body: await renderPdf(typ),
    };
  }

  async exportGradingSheet(
    offeringId: string,
    format: 'xlsx' | 'csv',
  ): Promise<ExportFile> {
    const data = await this.loadData(offeringId);
    const enrollments = await this.prisma.enrollment.findMany({
      where: { courseOfferingId: offeringId },
      include: { student: true },
    });
    const students = enrollments
      .map((e) => ({
        studentNumber: e.student.studentNumber,
        name: `${e.student.lastName}, ${e.student.firstName}`,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const stem = this.fileStem(data, 'grading-sheet');
    if (format === 'csv') {
      return {
        filename: `${stem}.csv`,
        contentType: 'text/csv; charset=utf-8',
        body: buildGradingSheetCsv(data, students),
      };
    }
    return {
      filename: `${stem}.xlsx`,
      contentType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      body: buildGradingSheetXlsx(data, students),
    };
  }
}
