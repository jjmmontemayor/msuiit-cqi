import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProgramRole } from '@prisma/client';
import type { AuthUser } from '../auth/access.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProgramDto } from './dto/create-program.dto';
import { UpdateProgramDto } from './dto/update-program.dto';

const DEFAULT_MAPPING_LEVELS = [
  { code: 'I', displayCode: 'I', label: 'Introduced', weight: 1 },
  { code: 'P', displayCode: 'P', label: 'Practiced', weight: 2 },
  { code: 'D', displayCode: 'D', label: 'Demonstrated', weight: 3 },
];

@Injectable()
export class ProgramsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateProgramDto, creator?: AuthUser) {
    try {
      return await this.createProgram(dto, creator);
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException('A program with that code already exists.');
      }
      throw err;
    }
  }

  private createProgram(dto: CreateProgramDto, creator?: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const program = await tx.program.create({ data: dto });
      // So that whoever started it can go on to set it up.
      if (creator && !creator.isAdmin) {
        await tx.userProgramRole.create({
          data: {
            userId: creator.id,
            programId: program.id,
            role: ProgramRole.PROGRAM_CHAIR,
          },
        });
      }
      await tx.mappingLevel.createMany({
        data: DEFAULT_MAPPING_LEVELS.map((level) => ({
          programId: program.id,
          ...level,
        })),
      });
      await tx.attainmentBenchmark.create({
        data: { programId: program.id, percentage: 70 },
      });
      if (creator) {
        await tx.programActivity.create({
          data: {
            programId: program.id,
            userId: creator.id,
            userName: creator.fullName,
          },
        });
      }
      return program;
    });
  }

  // Only the given programs, when a list is passed.
  findAll(ids?: string[]) {
    return this.prisma.program.findMany({
      where: ids ? { id: { in: ids } } : undefined,
      orderBy: { code: 'asc' },
    });
  }

  // How far each program's setup has got, for the live dashboard.
  async setupStats() {
    const programs = await this.prisma.program.findMany({
      orderBy: { code: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        createdAt: true,
        activity: true,
        _count: { select: { plos: true, curriculumCourses: true } },
      },
    });
    return Promise.all(
      programs.map(async (p) => {
        const [withClos, mappings] = await Promise.all([
          this.prisma.clo.findMany({
            where: { course: { curriculumCourses: { some: { programId: p.id } } } },
            distinct: ['courseId'],
            select: { courseId: true },
          }),
          this.prisma.cloPloMapping.count({ where: { plo: { programId: p.id } } }),
        ]);
        return {
          id: p.id,
          code: p.code,
          name: p.name,
          createdAt: p.createdAt,
          plos: p._count.plos,
          courses: p._count.curriculumCourses,
          coursesWithClos: withClos.length,
          mappings,
          lastEditor: p.activity?.userName ?? null,
          lastEditedAt: p.activity?.at ?? null,
        };
      }),
    );
  }

  async findOne(idOrCode: string) {
    const program = await this.prisma.program.findFirst({
      where: { OR: [{ id: idOrCode }, { code: idOrCode }] },
    });
    if (!program) {
      throw new NotFoundException(`Program ${idOrCode} not found`);
    }
    return program;
  }

  async update(idOrCode: string, dto: UpdateProgramDto) {
    const program = await this.findOne(idOrCode);
    return this.prisma.program.update({ where: { id: program.id }, data: dto });
  }

  async remove(idOrCode: string) {
    const program = await this.findOne(idOrCode);
    const students = await this.prisma.student.count({
      where: { programId: program.id },
    });
    if (students > 0) {
      throw new ConflictException(
        `This program has ${students} student record(s) and cannot be removed.`,
      );
    }
    return this.prisma.program.delete({ where: { id: program.id } });
  }
}
