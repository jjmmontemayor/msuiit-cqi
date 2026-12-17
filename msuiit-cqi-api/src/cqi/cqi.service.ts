import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SyllabusService, type ExportFile } from '../syllabus/syllabus.service';
import { renderPdf } from '../syllabus/render-pdf';
import { SurveyService } from '../survey/survey.service';
import {
  achievement,
  DEFAULT_BENCHMARK_SCORE,
  DEFAULT_TARGET_PERCENTAGE,
} from './achievement';
import { buildCourseCqiTyp, type CourseCqiDocument } from './course-cqi.typ';
import { indicatorResult, type IndicatorScore } from './indicator-results';
import {
  buildProgramCqiTyp,
  type IndicatorCourseRow,
  type ProgramOutcome,
} from './program-cqi.typ';
import type { SaveCourseCqiDto, SaveProgramCqiDto } from './dto/cqi.dto';

const SEMESTER_ORDER = { FIRST: 1, SECOND: 2, SUMMER: 3 } as const;

const blankToNull = (s: string | undefined) => s?.trim() || null;

@Injectable()
export class CqiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly syllabus: SyllabusService,
    private readonly surveys: SurveyService,
  ) {}

  private async findOffering(id: string) {
    const offering = await this.prisma.courseOffering.findUnique({
      where: { id },
      include: {
        course: true,
        academicTerm: true,
        cqiReport: {
          include: { actions: { orderBy: { displayOrder: 'asc' } } },
        },
      },
    });
    if (!offering) {
      throw new NotFoundException(`Course offering ${id} not found`);
    }
    return offering;
  }

  // The cycle of a course's report follows from the order the course's
  // reports were first saved: the first is the first cycle, the second the
  // second, and any after that continuous. A report not saved yet comes last.
  private async cycleOf(offering: { id: string; courseId: string }) {
    const reports = await this.prisma.courseCqiReport.findMany({
      where: { courseOffering: { courseId: offering.courseId } },
      orderBy: { createdAt: 'asc' },
      select: { courseOfferingId: true },
    });
    const at = reports.findIndex((r) => r.courseOfferingId === offering.id);
    const n = at >= 0 ? at + 1 : reports.length + 1;
    return n === 1 ? 'FIRST' : n === 2 ? 'SECOND' : 'CONTINUOUS';
  }

  // Improvement Monitor rows of the most recent earlier report of the course,
  // offered as a starting point for the next cycle.
  private async previousActions(
    offering: Awaited<ReturnType<CqiService['findOffering']>>,
  ) {
    const rank = (t: { schoolYearStart: number; semester: string }) =>
      t.schoolYearStart * 10 +
      SEMESTER_ORDER[t.semester as keyof typeof SEMESTER_ORDER];
    const reports = await this.prisma.courseCqiReport.findMany({
      where: {
        courseOffering: {
          courseId: offering.courseId,
          id: { not: offering.id },
        },
        actions: { some: {} },
      },
      include: {
        actions: { orderBy: { displayOrder: 'asc' } },
        courseOffering: { include: { academicTerm: true } },
      },
    });
    const previous = reports
      .filter(
        (r) =>
          rank(r.courseOffering.academicTerm) < rank(offering.academicTerm),
      )
      .sort(
        (a, b) =>
          rank(b.courseOffering.academicTerm) -
          rank(a.courseOffering.academicTerm),
      )[0];
    return (previous?.actions ?? []).map((a) => ({
      actionTaken: null,
      issue: a.issue,
      suggestion: a.suggestion,
      outcomes: a.outcomes,
    }));
  }

  async getCourseReport(offeringId: string) {
    const offering = await this.findOffering(offeringId);
    const data = await this.syllabus.loadData(offeringId);
    const [settings, attainments] = await Promise.all([
      this.prisma.offeringClo.findMany({
        where: { courseOfferingId: offeringId },
      }),
      this.prisma.cloAttainment.findMany({
        where: { enrollment: { courseOfferingId: offeringId } },
        include: { clo: true },
      }),
    ]);

    const clos = data.clos.map((clo) => {
      const setting = settings.find((s) => s.cloId === clo.id);
      const benchmarkScore = setting?.benchmarkScore ?? DEFAULT_BENCHMARK_SCORE;
      const targetPercentage =
        setting?.targetPercentage ?? DEFAULT_TARGET_PERCENTAGE;
      // By code: a student's score may be stored against the CLO of their own
      // cohort's curriculum version.
      const scores = attainments
        .filter((a) => a.clo.code === clo.code)
        .map((a) => Number(a.score));
      return {
        id: clo.id,
        code: clo.code,
        description: clo.description,
        methods: data.tasks
          .filter((t) => t.included && t.cloId === clo.id)
          .map((t) => t.name),
        benchmarkScore,
        targetPercentage,
        ...achievement(scores, benchmarkScore, targetPercentage),
      };
    });

    const report = offering.cqiReport;
    const carried = report ? [] : await this.previousActions(offering);
    return {
      offeringId,
      courseCode: offering.course.code,
      courseTitle: offering.course.title,
      termLabel: offering.academicTerm.label,
      section: offering.section,
      instructorName: offering.instructorName,
      population: new Set(attainments.map((a) => a.enrollmentId)).size,
      clos,
      cycle: await this.cycleOf(offering),
      reflection: report ? this.reflectionOf(report) : null,
      preparedBy: report?.preparedBy ?? offering.instructorName,
      endorsedBy: report?.endorsedBy ?? null,
      approvedBy: report?.approvedBy ?? offering.approvedBy,
      actions: report
        ? report.actions.map((a) => ({
            actionTaken: a.actionTaken,
            issue: a.issue,
            suggestion: a.suggestion,
            outcomes: a.outcomes,
          }))
        : carried,
      actionsCarriedOver: carried.length > 0,
    };
  }

  // Reports saved before the reflection became one text hold five answers.
  private reflectionOf(r: {
    reflection: string | null;
    successFactors: string | null;
    expectationsMet: string | null;
    adjustments: string | null;
    resources: string | null;
    previousResults: string | null;
  }) {
    if (r.reflection != null) return r.reflection;
    const old = [
      r.successFactors,
      r.expectationsMet,
      r.adjustments,
      r.resources,
      r.previousResults,
    ].filter((t): t is string => !!t?.trim());
    return old.length ? old.join('\n\n') : null;
  }

  async saveCourseReport(offeringId: string, dto: SaveCourseCqiDto) {
    const offering = await this.findOffering(offeringId);
    const fields = {
      cycle: await this.cycleOf(offering),
      reflection: blankToNull(dto.reflection),
      preparedBy: blankToNull(dto.preparedBy),
      endorsedBy: blankToNull(dto.endorsedBy),
      approvedBy: blankToNull(dto.approvedBy),
    };
    const actions = dto.actions
      .map((a) => ({
        actionTaken: blankToNull(a.actionTaken),
        issue: blankToNull(a.issue),
        suggestion: blankToNull(a.suggestion),
        outcomes: blankToNull(a.outcomes),
      }))
      .filter((a) => Object.values(a).some(Boolean))
      .map((a, displayOrder) => ({ ...a, displayOrder }));

    await this.prisma.$transaction(async (tx) => {
      const report = await tx.courseCqiReport.upsert({
        where: { courseOfferingId: offeringId },
        create: { courseOfferingId: offeringId, ...fields },
        update: fields,
      });
      await tx.cqiAction.deleteMany({ where: { reportId: report.id } });
      await tx.cqiAction.createMany({
        data: actions.map((a) => ({ ...a, reportId: report.id })),
      });
      for (const { cloId, ...benchmark } of dto.benchmarks) {
        await tx.offeringClo.upsert({
          where: {
            courseOfferingId_cloId: { courseOfferingId: offeringId, cloId },
          },
          create: { courseOfferingId: offeringId, cloId, ...benchmark },
          update: benchmark,
        });
      }
    });
    return this.getCourseReport(offeringId);
  }

  // The college and department printed on the header come from the program
  // whose PLOs the course's CLOs map to.
  private async alignment(plos: { id: string }[], levelCodes: string[][]) {
    const none = { program: null, levels: levelCodes.map(() => null) };
    if (plos.length === 0) return none;
    const plo = await this.prisma.plo.findUnique({
      where: { id: plos[0].id },
      include: {
        program: { include: { college: true, mappingLevels: true } },
      },
    });
    if (!plo) return none;
    const weight = new Map(
      plo.program.mappingLevels.map((l) => [l.displayCode, l.weight]),
    );
    return {
      program: plo.program,
      // For the course as a whole, the strongest level among its CLOs.
      levels: levelCodes.map(
        (codes) =>
          [...codes].sort(
            (a, b) => (weight.get(b) ?? 0) - (weight.get(a) ?? 0),
          )[0] ?? null,
      ),
    };
  }

  async exportCourseReport(
    offeringId: string,
    format: 'pdf' | 'typ',
  ): Promise<ExportFile> {
    const [report, data, offering] = await Promise.all([
      this.getCourseReport(offeringId),
      this.syllabus.loadData(offeringId),
      this.findOffering(offeringId),
    ]);
    // Only counts go in the report; comments could identify a student.
    const surveys = (await this.surveys.list(offeringId)).filter(
      (s) => s.responseCount > 0,
    );
    const { program, levels } = await this.alignment(
      data.plos,
      data.plos.map((p) =>
        data.clos.map((c) => data.mappings[`${c.id}::${p.id}`]).filter(Boolean),
      ),
    );

    const doc: CourseCqiDocument = {
      college: program?.college?.name ?? null,
      department: program?.department ?? null,
      course: offering.course,
      modality: offering.modality,
      term: offering.academicTerm,
      population: report.population,
      cycle: report.cycle,
      clos: report.clos,
      surveys,
      plos: data.plos.map((p, i) => ({
        code: p.code,
        description: p.description,
        level: levels[i],
      })),
      // Rows carried from an earlier cycle only count once they're saved.
      actions: report.actionsCarriedOver ? [] : report.actions,
      reflection: report.reflection,
      preparedBy: report.preparedBy,
      endorsedBy: report.endorsedBy,
      approvedBy: report.approvedBy,
    };

    const typ = buildCourseCqiTyp(doc);
    const stem = `${offering.course.code}-${offering.academicTerm.schoolYearStart}-${offering.academicTerm.schoolYearEnd}-cqi`;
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

  private async findProgram(programId: string) {
    const program = await this.prisma.program.findUnique({
      where: { id: programId },
      include: {
        college: true,
        cqiReports: {
          orderBy: [{ endYear: 'desc' }, { startYear: 'desc' }],
          include: { outcomes: true },
        },
      },
    });
    if (!program) {
      throw new NotFoundException(`Program ${programId} not found`);
    }
    return program;
  }

  // Per PLO, each performance indicator with a row for every key course: a
  // course with a CLO mapped to the indicator. If the program has marked
  // courses as PLO assessment targets, only those count.
  private async programOutcomes(
    programId: string,
    startYear: number,
    endYear: number,
  ): Promise<Omit<ProgramOutcome, 'analysis' | 'recommendation'>[]> {
    const inPeriod = {
      academicTerm: {
        schoolYearStart: { gte: startYear },
        schoolYearEnd: { lte: endYear },
      },
    };
    const [plos, targets] = await Promise.all([
      this.prisma.plo.findMany({
        where: { programId },
        orderBy: { displayOrder: 'asc' },
        include: {
          performanceIndicators: {
            orderBy: { displayOrder: 'asc' },
            include: {
              cloPiMappings: {
                include: { clo: { include: { course: true } } },
              },
            },
          },
        },
      }),
      this.prisma.curriculumCourse.findMany({
        where: { programId, isPloAssessmentTarget: true },
      }),
    ]);
    const targetIds = new Set(targets.map((t) => t.courseId));
    const isKey = (courseId: string) =>
      targetIds.size === 0 || targetIds.has(courseId);

    const cloIds = [
      ...new Set(
        plos.flatMap((p) =>
          p.performanceIndicators.flatMap((pi) =>
            pi.cloPiMappings.map((m) => m.cloId),
          ),
        ),
      ),
    ];
    const courseIds = [
      ...new Set(
        plos.flatMap((p) =>
          p.performanceIndicators.flatMap((pi) =>
            pi.cloPiMappings.map((m) => m.clo.courseId),
          ),
        ),
      ),
    ];
    const [attainments, settings, tasks] = await Promise.all([
      this.prisma.cloAttainment.findMany({
        where: {
          cloId: { in: cloIds },
          enrollment: {
            student: { programId, cohortId: { not: null } },
            courseOffering: inPeriod,
          },
        },
        include: { enrollment: true },
      }),
      this.prisma.offeringClo.findMany({
        where: { cloId: { in: cloIds }, courseOffering: inPeriod },
      }),
      this.prisma.assessmentTask.findMany({
        where: {
          included: true,
          cloId: { not: null },
          courseOffering: { ...inPeriod, courseId: { in: courseIds } },
        },
        include: { clo: true, courseOffering: true },
      }),
    ]);
    const settingOf = new Map(
      settings.map((s) => [`${s.courseOfferingId}::${s.cloId}`, s]),
    );
    const defaults = {
      benchmarkScore: DEFAULT_BENCHMARK_SCORE,
      targetPercentage: DEFAULT_TARGET_PERCENTAGE,
    };

    return plos.map((plo) => ({
      ploId: plo.id,
      code: plo.code,
      description: plo.description,
      indicators: plo.performanceIndicators.map((pi) => {
        const mappings = pi.cloPiMappings.filter((m) => isKey(m.clo.courseId));
        const courses = new Map(
          mappings.map((m) => [m.clo.courseId, m.clo.course]),
        );
        const rows: IndicatorCourseRow[] = [...courses.values()]
          .sort((a, b) => a.code.localeCompare(b.code))
          .map((course) => {
            const own = mappings.filter((m) => m.clo.courseId === course.id);
            const ids = new Set(own.map((m) => m.cloId));
            const codes = new Set(own.map((m) => m.clo.code));
            const scores: IndicatorScore[] = attainments
              .filter((a) => ids.has(a.cloId))
              .map((a) => {
                const setting = settingOf.get(
                  `${a.enrollment.courseOfferingId}::${a.cloId}`,
                );
                return {
                  studentId: a.enrollment.studentId,
                  score: Number(a.score),
                  benchmarkScore:
                    setting?.benchmarkScore ?? defaults.benchmarkScore,
                  targetPercentage:
                    setting?.targetPercentage ?? defaults.targetPercentage,
                };
              });
            // What the mapping says, else what the syllabi assess the CLO
            // with, else the indicator's general instrument.
            let methods = own
              .map((m) => m.assessmentMethod?.trim())
              .filter((m): m is string => !!m);
            if (methods.length === 0) {
              methods = tasks
                .filter(
                  (t) =>
                    t.courseOffering.courseId === course.id &&
                    codes.has(t.clo!.code),
                )
                .map((t) => t.name);
            }
            if (methods.length === 0 && pi.assessment) {
              methods = [pi.assessment];
            }
            return {
              courseCode: course.code,
              courseTitle: course.title,
              methods: [...new Set(methods)],
              ...indicatorResult(scores, defaults),
            };
          });
        return { code: pi.code, description: pi.description, courses: rows };
      }),
    }));
  }

  // Roster students (those in a batch) with a score in a term of the period.
  private population(programId: string, startYear: number, endYear: number) {
    return this.prisma.student.count({
      where: {
        programId,
        cohortId: { not: null },
        enrollments: {
          some: {
            cloAttainments: { some: {} },
            courseOffering: {
              academicTerm: {
                schoolYearStart: { gte: startYear },
                schoolYearEnd: { lte: endYear },
              },
            },
          },
        },
      },
    });
  }

  async getProgramReport(
    programId: string,
    startYear?: number,
    endYear?: number,
  ) {
    const program = await this.findProgram(programId);
    const latest = program.cqiReports[0];
    const start = startYear ?? latest?.startYear ?? null;
    const end = endYear ?? latest?.endYear ?? null;
    const saved = program.cqiReports.find(
      (r) => r.startYear === start && r.endYear === end,
    );
    const hasPeriod = start != null && end != null;
    const [population, outcomes] = hasPeriod
      ? await Promise.all([
          this.population(programId, start, end),
          this.programOutcomes(programId, start, end),
        ])
      : [null, []];

    return {
      programName: program.name,
      department: program.department,
      college: program.college?.name ?? null,
      startYear: start,
      endYear: end,
      cycle: saved?.cycle ?? 'FIRST',
      population,
      isSaved: !!saved,
      previousChanges: saved?.previousChanges ?? null,
      assessmentRevisions: saved?.assessmentRevisions ?? null,
      submittedBy: saved?.submittedBy ?? null,
      reviewedBy: saved?.reviewedBy ?? null,
      approvedBy: saved?.approvedBy ?? null,
      submittedDate: saved?.submittedDate ?? null,
      reviewedDate: saved?.reviewedDate ?? null,
      approvedDate: saved?.approvedDate ?? null,
      outcomes: outcomes.map((o) => {
        const written = saved?.outcomes.find((w) => w.ploId === o.ploId);
        return {
          ...o,
          analysis: written?.analysis ?? null,
          recommendation: written?.recommendation ?? null,
        };
      }),
      saved: program.cqiReports.map((r) => ({
        startYear: r.startYear,
        endYear: r.endYear,
        cycle: r.cycle,
      })),
    };
  }

  async saveProgramReport(programId: string, dto: SaveProgramCqiDto) {
    const { startYear, endYear, outcomes, ...rest } = dto;
    if (endYear <= startYear) {
      throw new BadRequestException(
        'The assessment period must end after it starts.',
      );
    }
    await this.findProgram(programId);
    // Only what was sent is written; a blank clears the field.
    const fields: Record<string, string | null> = {};
    for (const [key, value] of Object.entries(rest)) {
      if (key !== 'cycle' && value !== undefined) {
        fields[key] = blankToNull(value);
      }
    }

    await this.prisma.$transaction(async (tx) => {
      const report = await tx.programCqiReport.upsert({
        where: {
          programId_startYear_endYear: { programId, startYear, endYear },
        },
        create: {
          programId,
          startYear,
          endYear,
          cycle: dto.cycle,
          ...fields,
        },
        update: { cycle: dto.cycle, ...fields },
      });
      for (const { ploId, analysis, recommendation } of outcomes ?? []) {
        const plo = await tx.plo.findFirst({ where: { id: ploId, programId } });
        if (!plo) {
          throw new BadRequestException('That PLO is not in this program.');
        }
        const written = {
          analysis: blankToNull(analysis),
          recommendation: blankToNull(recommendation),
        };
        await tx.programCqiOutcome.upsert({
          where: { reportId_ploId: { reportId: report.id, ploId } },
          create: { reportId: report.id, ploId, ...written },
          update: written,
        });
      }
    });
    return this.getProgramReport(programId, startYear, endYear);
  }

  async exportProgramReport(
    programId: string,
    startYear: number,
    endYear: number,
    format: 'pdf' | 'typ',
  ): Promise<ExportFile> {
    if (endYear <= startYear) {
      throw new BadRequestException(
        'The assessment period must end after it starts.',
      );
    }
    const report = await this.getProgramReport(programId, startYear, endYear);
    const typ = buildProgramCqiTyp({
      ...report,
      startYear,
      endYear,
      population: report.population ?? 0,
      approval: [
        { name: report.submittedBy, date: report.submittedDate },
        { name: report.reviewedBy, date: report.reviewedDate },
        { name: report.approvedBy, date: report.approvedDate },
      ],
    });
    const stem = `program-cqi-${startYear}-${endYear}`;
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
}
