import { CHAIR, Can, READ, ROSTER } from '../auth/access';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CohortsService } from './cohorts.service';
import { CreateCohortDto } from './dto/create-cohort.dto';
import { UpdateCohortDto } from './dto/update-cohort.dto';

@Controller('cohorts')
export class CohortsController {
  constructor(private readonly cohortsService: CohortsService) {}

  @Post()
  @Can(CHAIR, 'body.programId:program', 'body.curriculumVersionId:curriculumVersion')
  create(@Body() dto: CreateCohortDto) {
    return this.cohortsService.create(dto);
  }

  @Get()
  @Can(READ, 'query.programId:program')
  findAll(@Query('programId') programId?: string) {
    return this.cohortsService.findAll(programId);
  }

  @Get(':id')
  @Can(READ, 'param.id:cohort')
  findOne(@Param('id') id: string) {
    return this.cohortsService.findOne(id);
  }

  @Patch(':id')
  @Can(CHAIR, 'param.id:cohort', 'body.programId:program', 'body.curriculumVersionId:curriculumVersion')
  update(@Param('id') id: string, @Body() dto: UpdateCohortDto) {
    return this.cohortsService.update(id, dto);
  }

  @Delete(':id')
  @Can(CHAIR, 'param.id:cohort')
  remove(@Param('id') id: string) {
    return this.cohortsService.remove(id);
  }

  @Post(':id/students/upload')
  @Can(ROSTER, 'param.id:cohort')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  importStudents(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.cohortsService.importStudents(id, file);
  }
}
