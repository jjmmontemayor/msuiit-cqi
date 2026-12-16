import { Can, READ, ROSTER } from '../auth/access';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { EnrollmentsService } from './enrollments.service';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';

@Controller('enrollments')
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Post()
  @Can(ROSTER, 'body.studentId:student', 'body.courseOfferingId:offering')
  create(@Body() dto: CreateEnrollmentDto) {
    return this.enrollmentsService.create(dto);
  }

  @Get()
  @Can(READ, 'query.studentId:student', 'query.courseOfferingId:offering')
  findAll(
    @Query('studentId') studentId?: string,
    @Query('courseOfferingId') courseOfferingId?: string,
  ) {
    return this.enrollmentsService.findAll({ studentId, courseOfferingId });
  }

  @Get(':id')
  @Can(READ, 'param.id:enrollment')
  findOne(@Param('id') id: string) {
    return this.enrollmentsService.findOne(id);
  }

  @Delete(':id')
  @Can(ROSTER, 'param.id:enrollment')
  remove(@Param('id') id: string) {
    return this.enrollmentsService.remove(id);
  }
}
