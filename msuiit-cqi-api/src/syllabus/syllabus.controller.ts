import { Can, READ, TEACH } from '../auth/access';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SyllabusPdfImportService } from './pdf-import/pdf-import.service';
import type { Response } from 'express';
import { SyllabusService, type ExportFile } from './syllabus.service';
import {
  CreateAssessmentTaskDto,
  SetTaskClosDto,
  UpdateTaskCloDto,
  SetAlignmentDto,
  UpdateAssessmentTaskDto,
  UpsertOfferingCloDto,
} from './dto/blueprint.dto';

function send(res: Response, file: ExportFile) {
  res.setHeader('Content-Type', file.contentType);
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${file.filename}"`,
  );
  res.send(file.body);
}

@Controller()
export class SyllabusController {
  constructor(
    private readonly syllabusService: SyllabusService,
    private readonly pdfImport: SyllabusPdfImportService,
  ) {}

  // Fills a syllabus from an uploaded syllabus PDF.
  @Post('course-offerings/:id/import-pdf')
  @Can(TEACH, 'param.id:offering')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  importPdf(@Param('id') id: string, @UploadedFile() file: Express.Multer.File) {
    return this.pdfImport.importPdf(id, file);
  }

  @Get('course-offerings/:id/blueprint')
  @Can(READ, 'param.id:offering')
  blueprint(@Param('id') id: string) {
    return this.syllabusService.getBlueprint(id);
  }

  @Put('course-offerings/:id/clos/:cloId')
  @Can(TEACH, 'param.id:offering', 'param.cloId:clo')
  upsertClo(
    @Param('id') id: string,
    @Param('cloId') cloId: string,
    @Body() dto: UpsertOfferingCloDto,
  ) {
    return this.syllabusService.upsertOfferingClo(id, cloId, dto);
  }

  @Put('course-offerings/:id/alignment')
  @Can(TEACH, 'param.id:offering')
  setAlignment(@Param('id') id: string, @Body() dto: SetAlignmentDto) {
    return this.syllabusService.setAlignment(id, dto);
  }

  @Post('course-offerings/:id/assessment-tasks')
  @Can(TEACH, 'param.id:offering', 'body.cloId:clo', 'body.learningPlanEntryId:entry')
  createTask(@Param('id') id: string, @Body() dto: CreateAssessmentTaskDto) {
    return this.syllabusService.createTask(id, dto);
  }

  @Patch('assessment-tasks/:taskId')
  @Can(TEACH, 'param.taskId:task', 'body.cloId:clo', 'body.learningPlanEntryId:entry')
  updateTask(
    @Param('taskId') taskId: string,
    @Body() dto: UpdateAssessmentTaskDto,
  ) {
    return this.syllabusService.updateTask(taskId, dto);
  }

  // Which CLOs one task counts toward, and how its points are split.
  @Put('assessment-tasks/:taskId/clos')
  @Can(TEACH, 'param.taskId:task')
  setTaskClos(@Param('taskId') taskId: string, @Body() dto: SetTaskClosDto) {
    return this.syllabusService.setTaskClos(taskId, dto);
  }

  @Patch('assessment-tasks/:taskId/clos/:cloId')
  @Can(TEACH, 'param.taskId:task')
  updateTaskClo(
    @Param('taskId') taskId: string,
    @Param('cloId') cloId: string,
    @Body() dto: UpdateTaskCloDto,
  ) {
    return this.syllabusService.updateTaskClo(taskId, cloId, dto);
  }

  @Delete('assessment-tasks/:taskId')
  @Can(TEACH, 'param.taskId:task')
  removeTask(@Param('taskId') taskId: string) {
    return this.syllabusService.removeTask(taskId);
  }

  @Get('course-offerings/:id/export/syllabus')
  @Can(READ, 'param.id:offering')
  async exportSyllabus(
    @Param('id') id: string,
    @Query('format') format: string = 'pdf',
    @Res() res: Response,
  ) {
    if (format !== 'pdf' && format !== 'typ') {
      throw new BadRequestException('format must be pdf or typ');
    }
    send(res, await this.syllabusService.exportSyllabus(id, format));
  }

  @Get('course-offerings/:id/export/grading-sheet')
  @Can(READ, 'param.id:offering')
  async exportGradingSheet(
    @Param('id') id: string,
    @Query('format') format: string = 'xlsx',
    @Res() res: Response,
  ) {
    if (format !== 'xlsx' && format !== 'csv') {
      throw new BadRequestException('format must be xlsx or csv');
    }
    send(res, await this.syllabusService.exportGradingSheet(id, format));
  }
}
