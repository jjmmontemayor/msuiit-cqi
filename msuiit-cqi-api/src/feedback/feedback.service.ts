import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FeedbackKind, FeedbackStatus } from '@prisma/client';
import type { AuthUser } from '../auth/access.service';
import { PrismaService } from '../prisma/prisma.service';

export const MAX_FILES = 5;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

const LIST_SELECT = {
  id: true,
  kind: true,
  title: true,
  description: true,
  pageUrl: true,
  userName: true,
  userEmail: true,
  status: true,
  adminNote: true,
  createdAt: true,
  files: { select: { id: true, fileName: true, mimeType: true, size: true } },
} as const;

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    user: AuthUser,
    body: Record<string, string | undefined>,
    files: Express.Multer.File[],
  ) {
    const kind = body.kind === 'FEATURE' ? FeedbackKind.FEATURE : FeedbackKind.BUG;
    const title = (body.title ?? '').trim().slice(0, 200);
    const description = (body.description ?? '').trim().slice(0, 10000);
    if (!title) throw new BadRequestException('Add a short title.');
    if (!description) throw new BadRequestException('Describe the issue or request.');
    if (files.length > MAX_FILES) {
      throw new BadRequestException(`Attach at most ${MAX_FILES} files.`);
    }
    return this.prisma.feedback.create({
      data: {
        kind,
        title,
        description,
        pageUrl: body.pageUrl?.trim().slice(0, 500) || null,
        userId: user.id,
        userName: user.fullName,
        userEmail: user.email,
        files: {
          create: files.map((f) => ({
            fileName: Buffer.from(f.originalname, 'latin1').toString('utf8').slice(0, 200),
            mimeType: f.mimetype || 'application/octet-stream',
            size: f.size,
            data: new Uint8Array(f.buffer),
          })),
        },
      },
      select: { id: true },
    });
  }

  mine(user: AuthUser) {
    return this.prisma.feedback.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      select: LIST_SELECT,
    });
  }

  all() {
    return this.prisma.feedback.findMany({
      orderBy: { createdAt: 'desc' },
      select: LIST_SELECT,
    });
  }

  async update(id: string, status?: string, adminNote?: string) {
    const data: { status?: FeedbackStatus; adminNote?: string | null } = {};
    if (status !== undefined) {
      if (!(status in FeedbackStatus)) throw new BadRequestException('Unknown status.');
      data.status = status as FeedbackStatus;
    }
    if (adminNote !== undefined) data.adminNote = adminNote.trim().slice(0, 5000) || null;
    try {
      return await this.prisma.feedback.update({ where: { id }, data, select: { id: true } });
    } catch {
      throw new NotFoundException('Report not found.');
    }
  }

  async remove(id: string) {
    await this.prisma.feedback.deleteMany({ where: { id } });
  }

  // The reporter or an admin may download a file.
  async file(user: AuthUser, id: string) {
    const file = await this.prisma.feedbackFile.findUnique({
      where: { id },
      include: { feedback: { select: { userId: true } } },
    });
    if (!file) throw new NotFoundException('File not found.');
    if (!user.isAdmin && file.feedback.userId !== user.id) {
      throw new ForbiddenException('Not your report.');
    }
    return file;
  }
}
