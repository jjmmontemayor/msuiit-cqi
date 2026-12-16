import { Can, READ, ROSTER } from '../auth/access';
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
import { StudentsService } from './students.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentDto } from './dto/update-student.dto';

@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Post()
  @Can(ROSTER, 'body.programId:program', 'body.cohortId:cohort')
  create(@Body() dto: CreateStudentDto) {
    return this.studentsService.create(dto);
  }

  @Get()
  @Can(READ, 'query.programId:program', 'query.cohortId:cohort')
  findAll(
    @Query('programId') programId?: string,
    @Query('cohortId') cohortId?: string,
  ) {
    return this.studentsService.findAll({ programId, cohortId });
  }

  @Get(':id')
  @Can(READ, 'param.id:student')
  findOne(@Param('id') id: string) {
    return this.studentsService.findOne(id);
  }

  @Patch(':id')
  @Can(ROSTER, 'param.id:student', 'body.programId:program', 'body.cohortId:cohort')
  update(@Param('id') id: string, @Body() dto: UpdateStudentDto) {
    return this.studentsService.update(id, dto);
  }

  @Delete(':id')
  @Can(ROSTER, 'param.id:student')
  remove(@Param('id') id: string) {
    return this.studentsService.remove(id);
  }
}
