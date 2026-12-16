import { CHAIR, Can, READ, TEACH } from '../auth/access';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { CqiService } from './cqi.service';
import type { ExportFile } from '../syllabus/syllabus.service';
import { SaveCourseCqiDto, SaveProgramCqiDto } from './dto/cqi.dto';

const optionalYear = new ParseIntPipe({ optional: true });

function send(res: Response, file: ExportFile) {
  res.setHeader('Content-Type', file.contentType);
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${file.filename}"`,
  );
  res.send(file.body);
}

@Controller()
export class CqiController {
  constructor(private readonly cqiService: CqiService) {}

  @Get('course-offerings/:id/cqi')
  @Can(READ, 'param.id:offering')
  courseReport(@Param('id') id: string) {
    return this.cqiService.getCourseReport(id);
  }

  @Put('course-offerings/:id/cqi')
  @Can(TEACH, 'param.id:offering')
  saveCourseReport(@Param('id') id: string, @Body() dto: SaveCourseCqiDto) {
    return this.cqiService.saveCourseReport(id, dto);
  }

  @Get('course-offerings/:id/cqi/export')
  @Can(READ, 'param.id:offering')
  async exportCourseReport(
    @Param('id') id: string,
    @Res() res: Response,
    @Query('format') format: string = 'pdf',
  ) {
    if (format !== 'pdf' && format !== 'typ') {
      throw new BadRequestException('format must be pdf or typ');
    }
    send(res, await this.cqiService.exportCourseReport(id, format));
  }

  @Get('programs/:programId/cqi')
  @Can(READ, 'param.programId:program')
  programReport(
    @Param('programId') programId: string,
    @Query('startYear', optionalYear) startYear?: number,
    @Query('endYear', optionalYear) endYear?: number,
  ) {
    return this.cqiService.getProgramReport(programId, startYear, endYear);
  }

  @Get('programs/:programId/cqi/export')
  @Can(READ, 'param.programId:program')
  async exportProgramReport(
    @Param('programId') programId: string,
    @Res() res: Response,
    @Query('startYear', ParseIntPipe) startYear: number,
    @Query('endYear', ParseIntPipe) endYear: number,
    @Query('format') format: string = 'pdf',
  ) {
    if (format !== 'pdf' && format !== 'typ') {
      throw new BadRequestException('format must be pdf or typ');
    }
    send(
      res,
      await this.cqiService.exportProgramReport(
        programId,
        startYear,
        endYear,
        format,
      ),
    );
  }

  @Put('programs/:programId/cqi')
  @Can(CHAIR, 'param.programId:program')
  saveProgramReport(
    @Param('programId') programId: string,
    @Body() dto: SaveProgramCqiDto,
  ) {
    return this.cqiService.saveProgramReport(programId, dto);
  }
}
