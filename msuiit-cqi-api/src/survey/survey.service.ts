import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GENERIC_ITEMS, itemResults, type SurveyItem } from './survey.items';
import type {
  CreateSurveyDto,
  SubmitResponseDto,
  UpdateSurveyDto,
} from './dto/survey.dto';

const itemsOf = (items: Prisma.JsonValue) => items as unknown as SurveyItem[];

@Injectable()
export class SurveyService {
  constructor(private readonly prisma: PrismaService) {}

  async list(offeringId: string) {
    const surveys = await this.prisma.courseSurvey.findMany({
      where: { courseOfferingId: offeringId },
      include: { responses: { orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    });
    return surveys.map((s) => ({
      id: s.id,
      token: s.token,
      type: s.type as 'SPECIFIC' | 'GENERIC',
      isOpen: s.isOpen,
      openCount: s.openCount,
      lastOpenedAt: s.lastOpenedAt,
      responseCount: s.responses.length,
      results: itemResults(itemsOf(s.items), s.responses),
      comments: s.responses.map((r) => r.comment).filter((c) => !!c),
    }));
  }

  async create(offeringId: string, dto: CreateSurveyDto) {
    const offering = await this.prisma.courseOffering.findUnique({
      where: { id: offeringId },
    });
    if (!offering) {
      throw new NotFoundException(`Course offering ${offeringId} not found`);
    }
    const items: SurveyItem[] =
      dto.type === 'GENERIC'
        ? GENERIC_ITEMS
        : (dto.items ?? []).map((i) => ({
            cloCode: i.cloCode,
            text: i.text.trim(),
          }));
    if (items.length === 0) {
      throw new BadRequestException(
        'A course-specific survey needs at least one CLO statement.',
      );
    }
    const survey = await this.prisma.courseSurvey.create({
      data: {
        courseOfferingId: offeringId,
        type: dto.type,
        items: items as unknown as Prisma.InputJsonValue,
        // Unguessable: holding the link is the only thing that opens the form.
        token: randomBytes(16).toString('base64url'),
      },
    });
    return { id: survey.id, token: survey.token };
  }

  async update(id: string, dto: UpdateSurveyDto) {
    const survey = await this.prisma.courseSurvey.findUnique({
      where: { id },
    });
    if (!survey) throw new NotFoundException('Survey not found');
    await this.prisma.courseSurvey.update({
      where: { id },
      data: { isOpen: dto.isOpen },
    });
    return { ok: true };
  }

  // Only a survey nobody has answered: responses are never thrown away.
  async remove(id: string) {
    const { count } = await this.prisma.courseSurvey.deleteMany({
      where: { id, responses: { none: {} } },
    });
    if (count === 0) {
      throw new BadRequestException(
        'This survey has responses, so it can only be closed.',
      );
    }
    return { ok: true };
  }

  private async findByToken(token: string) {
    const survey = await this.prisma.courseSurvey.findUnique({
      where: { token },
      include: {
        courseOffering: { include: { course: true, academicTerm: true } },
      },
    });
    if (!survey) throw new NotFoundException('Survey not found');
    return survey;
  }

  // What a student sees: no scores, results or ids.
  async form(token: string) {
    const survey = await this.findByToken(token);
    await this.prisma.courseSurvey.update({
      where: { id: survey.id },
      data: { openCount: { increment: 1 }, lastOpenedAt: new Date() },
    });
    const { course, academicTerm, instructorName, section } =
      survey.courseOffering;
    return {
      courseCode: course.code,
      courseTitle: course.title,
      termLabel: academicTerm.label,
      section,
      instructorName,
      isOpen: survey.isOpen,
      items: itemsOf(survey.items),
    };
  }

  async submit(token: string, dto: SubmitResponseDto) {
    const survey = await this.findByToken(token);
    if (!survey.isOpen) {
      throw new ForbiddenException('This survey is closed.');
    }
    if (dto.ratings.length !== itemsOf(survey.items).length) {
      throw new BadRequestException('Answer every statement.');
    }
    await this.prisma.surveyResponse.create({
      data: {
        surveyId: survey.id,
        ratings: dto.ratings,
        comment: dto.comment?.trim() || null,
      },
    });
    return { ok: true };
  }
}
