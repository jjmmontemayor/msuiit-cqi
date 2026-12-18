import { SignedIn } from '../auth/access';
import type { AuthUser } from '../auth/access.service';
import { CurrentUser } from '../auth/current-user';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { FeedbackService, MAX_FILES, MAX_FILE_BYTES } from './feedback.service';

@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Post()
  @SignedIn()
  @UseInterceptors(
    FilesInterceptor('files', MAX_FILES, { limits: { fileSize: MAX_FILE_BYTES } }),
  )
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, string | undefined>,
    @UploadedFiles() files: Express.Multer.File[] = [],
  ) {
    return this.feedback.create(user, body, files ?? []);
  }

  @Get('mine')
  @SignedIn()
  mine(@CurrentUser() user: AuthUser) {
    return this.feedback.mine(user);
  }

  @Get('files/:id')
  @SignedIn()
  async file(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const f = await this.feedback.file(user, id);
    return new StreamableFile(f.data, {
      type: f.mimeType,
      disposition: `inline; filename*=UTF-8''${encodeURIComponent(f.fileName)}`,
    });
  }

  // Admin only (no access rule).
  @Get()
  all() {
    return this.feedback.all();
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() body: { status?: string; adminNote?: string },
  ) {
    return this.feedback.update(id, body.status, body.adminNote);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.feedback.remove(id);
  }
}
