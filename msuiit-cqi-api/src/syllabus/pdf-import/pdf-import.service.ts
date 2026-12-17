import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { extractPieces } from './extract';
import { parseSyllabus, type ParsedSyllabus } from './parse';

export interface ImportSummary {
  closMatched: number;
  closCreated: number;
  weeks: number;
  tasks: number;
  gradeBands: number;
  references: number;
  warnings: string[];
}

@Injectable()
export class SyllabusPdfImportService {
  constructor(private readonly prisma: PrismaService) {}

  // Reads a syllabus PDF and fills the offering with what it holds. What is
  // already on the syllabus is left alone, so importing never overwrites work.
  async importPdf(offeringId: string, file: Express.Multer.File | undefined) {
    if (!file?.buffer?.length) throw new BadRequestException('Choose a PDF file.');
    if (file.buffer.subarray(0, 5).toString() !== '%PDF-') {
      throw new BadRequestException('That file is not a PDF.');
    }
    const offering = await this.prisma.courseOffering.findUnique({
      where: { id: offeringId },
      include: { course: true },
    });
    if (!offering) throw new NotFoundException('Syllabus not found');

    let parsed: ParsedSyllabus;
    try {
      parsed = parseSyllabus(
        await extractPieces(new Uint8Array(file.buffer)),
      );
    } catch {
      throw new BadRequestException('The PDF could not be read.');
    }
    const warnings = [...parsed.warnings];
    if (
      parsed.info.code &&
      parsed.info.code.replace(/\s+/g, '').toUpperCase() !==
        offering.course.code.replace(/\s+/g, '').toUpperCase()
    ) {
      warnings.push(
        `The PDF is for ${parsed.info.code}, but this course is ${offering.course.code}.`,
      );
    }

    const summary: ImportSummary = {
      closMatched: 0,
      closCreated: 0,
      weeks: 0,
      tasks: 0,
      gradeBands: 0,
      references: 0,
      warnings,
    };
    const data: Record<string, unknown> = {};
    if (!offering.modality && parsed.info.modality) data.modality = parsed.info.modality;
    if (!offering.references && parsed.references.length) {
      data.references = parsed.references.join('\n');
      summary.references = parsed.references.length;
    }
    const sig = parsed.signatories;
    if (!offering.preparedBy && sig.preparedBy) data.preparedBy = sig.preparedBy;
    if (!offering.reviewedBy && sig.reviewedBy) data.reviewedBy = sig.reviewedBy;
    if (!offering.approvedBy && sig.approvedBy) data.approvedBy = sig.approvedBy;
    if (!offering.gradeScale && parsed.gradeScale.length) {
      data.gradeScale = parsed.gradeScale;
      summary.gradeBands = parsed.gradeScale.length;
    }
    if (Object.keys(data).length) {
      await this.prisma.courseOffering.update({ where: { id: offeringId }, data });
    }

    const cloByCode = await this.courseClos(offering.courseId, parsed.clos, summary);
    for (const parsedClo of parsed.clos) {
      const clo = cloByCode.get(parsedClo.code);
      if (!clo) {
        warnings.push(`${parsedClo.code} is not a CLO of this course; skipped.`);
        continue;
      }
      const block = parsed.blueprint.find((b) => b.cloCode === parsedClo.code);
      const existing = await this.prisma.offeringClo.findUnique({
        where: {
          courseOfferingId_cloId: { courseOfferingId: offeringId, cloId: clo.id },
        },
      });
      if (!existing) {
        await this.prisma.offeringClo.create({
          data: {
            courseOfferingId: offeringId,
            cloId: clo.id,
            weight: block?.weight ?? 0,
            taxonomy: block?.taxonomy ?? null,
            evidenceReference: block?.evidence ?? null,
            description:
              parsedClo.description !== clo.description ? parsedClo.description : null,
          },
        });
      }
      if (block) {
        const have = await this.prisma.assessmentTask.count({
          where: { courseOfferingId: offeringId, cloId: clo.id },
        });
        if (have === 0) {
          let left = 100;
          let order = await this.prisma.assessmentTask.count({
            where: { courseOfferingId: offeringId },
          });
          for (const task of block.tasks) {
            const weight = Math.max(0, Math.min(task.weight, left));
            left -= weight;
            await this.prisma.assessmentTask.create({
              data: {
                courseOfferingId: offeringId,
                cloId: clo.id,
                name: task.name.slice(0, 255),
                weight,
                displayOrder: order++,
              },
            });
            summary.tasks++;
          }
        }
      }
    }

    const hasPlan =
      (await this.prisma.learningPlanEntry.count({
        where: { courseOfferingId: offeringId },
      })) > 0;
    if (parsed.plan.length && hasPlan) {
      warnings.push('The syllabus already has a learning plan; the PDF plan was not imported.');
    } else {
      let week = 1;
      let order = 0;
      for (const row of parsed.plan) {
        const to = week + row.weeks - 1;
        await this.prisma.learningPlanEntry.create({
          data: {
            courseOfferingId: offeringId,
            weekLabel: to > week ? `${week} - ${to}` : `${week}`,
            displayOrder: order++,
            topics: row.topics || '(untitled)',
            lessonOutcome: row.lessonOutcomes.join('\n') || null,
            coLabels: row.cloCodes.join(',') || null,
            methodology: row.methodology.join('\n') || null,
            learningResources: row.resources.join('\n') || null,
            assessment: row.assessment.join('\n') || null,
          },
        });
        week = to + 1;
        summary.weeks += row.weeks;
      }
    }
    return summary;
  }

  // The course's CLOs by code in its current curriculum version. A course with
  // none gets the PDF's CLOs, in its program's latest version.
  private async courseClos(
    courseId: string,
    fromPdf: ParsedSyllabus['clos'],
    summary: ImportSummary,
  ) {
    const all = await this.prisma.clo.findMany({
      where: { courseId },
      orderBy: [{ curriculumVersion: { createdAt: 'desc' } }, { displayOrder: 'asc' }],
    });
    const map = new Map<string, { id: string; description: string }>();
    if (all.length) {
      for (const c of all.filter((c) => c.curriculumVersionId === all[0].curriculumVersionId)) {
        map.set(c.code, c);
        summary.closMatched++;
      }
      return map;
    }
    const link = await this.prisma.curriculumCourse.findFirst({ where: { courseId } });
    const version = link
      ? await this.prisma.curriculumVersion.findFirst({
          where: { programId: link.programId },
          orderBy: { createdAt: 'desc' },
        })
      : null;
    if (!version) {
      summary.warnings.push('The program has no curriculum version yet, so the CLOs could not be added.');
      return map;
    }
    summary.warnings.push('This course had no CLOs, so the PDF CLOs were added to it.');
    let order = 0;
    for (const c of fromPdf) {
      const created = await this.prisma.clo.create({
        data: {
          courseId,
          curriculumVersionId: version.id,
          code: c.code,
          description: c.description,
          displayOrder: order++,
        },
      });
      map.set(c.code, created);
      summary.closCreated++;
    }
    return map;
  }
}
