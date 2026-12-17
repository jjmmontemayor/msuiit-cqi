import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCurriculumCourseDto } from './dto/create-curriculum-course.dto';
import { UpdateCurriculumCourseDto } from './dto/update-curriculum-course.dto';

@Injectable()
export class CurriculumCoursesService {
  constructor(private readonly prisma: PrismaService) {}

  // CLOs are curriculum-version-scoped; nested course.clos here is only used
  // for display (e.g. a "N CLOs" count), so it's always narrowed to the most
  // recently created version rather than every version's CLOs merged
  // together.
  private async latestCloWhere(programId?: string) {
    // Scoped to the program so another program's newer version doesn't hide
    // this program's CLOs.
    const latestVersion = await this.prisma.curriculumVersion.findFirst({
      where: programId ? { programId } : undefined,
      orderBy: { createdAt: 'desc' },
    });
    return latestVersion
      ? { curriculumVersionId: latestVersion.id }
      : { curriculumVersionId: '__none__' };
  }

  async create(dto: CreateCurriculumCourseDto) {
    const created = await this.prisma.curriculumCourse.create({ data: dto });

    // A program has no curriculum version until it has courses; the first
    // course added generates one so CLOs and mappings have something to attach to.
    const versionCount = await this.prisma.curriculumVersion.count({
      where: { programId: dto.programId },
    });
    if (versionCount === 0) {
      const program = await this.prisma.program.findUniqueOrThrow({
        where: { id: dto.programId },
      });
      await this.prisma.curriculumVersion.create({
        data: {
          programId: dto.programId,
          code: `${new Date().getFullYear()}-Rev1`,
          description: `${program.code} curriculum (auto-generated)`,
          effectiveYear: new Date().getFullYear(),
        },
      });
    }

    return this.findOne(created.id);
  }

  async findAll(programId?: string) {
    const cloWhere = await this.latestCloWhere(programId);
    return this.prisma.curriculumCourse.findMany({
      where: programId ? { programId } : undefined,
      orderBy: [{ yearLevel: 'asc' }, { displayOrder: 'asc' }],
      include: {
        course: {
          include: {
            clos: { where: cloWhere, orderBy: { displayOrder: 'asc' } },
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const base = await this.prisma.curriculumCourse.findUnique({
      where: { id },
    });
    if (!base) {
      throw new NotFoundException(`Curriculum course ${id} not found`);
    }
    const cloWhere = await this.latestCloWhere(base.programId);
    return this.prisma.curriculumCourse.findUniqueOrThrow({
      where: { id },
      include: { course: { include: { clos: { where: cloWhere } } } },
    });
  }

  async update(id: string, dto: UpdateCurriculumCourseDto) {
    await this.findOne(id);
    return this.prisma.curriculumCourse.update({ where: { id }, data: dto });
  }

  // Takes a course out of the program. When another program also uses the
  // course, it is only unlinked from this one and everything else is kept.
  // Otherwise the course itself and its CLOs are deleted, which is refused
  // while it has a syllabus or locked CLOs (that work would be lost).
  async remove(id: string) {
    const link = await this.findOne(id);
    const usedElsewhere = await this.prisma.curriculumCourse.count({
      where: { courseId: link.courseId, id: { not: id } },
    });
    if (usedElsewhere > 0) {
      await this.prisma.curriculumCourse.delete({ where: { id } });
      return link;
    }

    const [syllabi, lockedClos] = await Promise.all([
      this.prisma.courseOffering.count({ where: { courseId: link.courseId } }),
      this.prisma.clo.count({
        where: { courseId: link.courseId, isLocked: true },
      }),
    ]);
    if (syllabi > 0) {
      throw new ConflictException(
        'This course has a syllabus, so it cannot be deleted. Delete its syllabi first.',
      );
    }
    if (lockedClos > 0) {
      throw new ConflictException(
        'This course has locked CLOs, so it cannot be deleted. Unlock them first.',
      );
    }
    await this.prisma.curriculumCourse.delete({ where: { id } });
    await this.prisma.course.delete({ where: { id: link.courseId } });
    return link;
  }
}
