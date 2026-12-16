import { CHAIR, SCORES, SignedIn } from '../auth/access';
import { AccessService } from '../auth/access.service';
import type { AuthUser } from '../auth/access.service';
import { CurrentUser } from '../auth/current-user';
import { Body, Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AttainmentUploadsService } from './attainment-uploads.service';
import { UploadAttainmentSheetDto } from './dto/upload-attainment-sheet.dto';

@Controller('attainment-uploads')
export class AttainmentUploadsController {
  constructor(
    private readonly attainmentUploadsService: AttainmentUploadsService,
    private readonly access: AccessService,
  ) {}

  @Post()
  @SignedIn()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  // Checked here: the form fields are not parsed yet when the guard runs.
  async upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadAttainmentSheetDto,
  ) {
    // Without a syllabus the sheet creates offerings across several courses,
    // which is the program chair's call.
    await this.access.require(user, dto.offeringId ? SCORES : CHAIR, [
      ['program', dto.programId],
      ['offering', dto.offeringId],
    ]);
    return this.attainmentUploadsService.upload(file, dto);
  }
}
