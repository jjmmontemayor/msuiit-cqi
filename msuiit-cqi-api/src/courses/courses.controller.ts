import { AnyProgram, Can, CHAIR, Public } from '../auth/access';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CoursesService } from './courses.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Post()
  @AnyProgram(CHAIR)
  create(@Body() dto: CreateCourseDto) {
    return this.coursesService.create(dto);
  }

  @Get()
  @Public()
  findAll(
    @Query('programId') programId?: string,
    @Query('cohortId') cohortId?: string,
    @Query('curriculumVersionId') curriculumVersionId?: string,
  ) {
    return this.coursesService.findAll(
      programId,
      cohortId,
      curriculumVersionId,
    );
  }

  @Get(':id')
  @Public()
  findOne(
    @Param('id') id: string,
    @Query('cohortId') cohortId?: string,
    @Query('curriculumVersionId') curriculumVersionId?: string,
  ) {
    return this.coursesService.findOne(id, cohortId, curriculumVersionId);
  }

  @Patch(':id')
  @Can(CHAIR, 'param.id:course')
  update(@Param('id') id: string, @Body() dto: UpdateCourseDto) {
    return this.coursesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.coursesService.remove(id);
  }
}
