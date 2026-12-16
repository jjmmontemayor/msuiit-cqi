import { Can, READ, Public } from '../auth/access';
import { Controller, Get, Query } from '@nestjs/common';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('clo-attainment-by-course')
  @Public()
  cloAttainmentByCourse(
    @Query('courseId') courseId?: string,
  ) {
    return this.reportsService.cloAttainmentByCourse(
      courseId,
      undefined,
    );
  }

  @Get('plo-attainment-by-course')
  @Can(READ, 'query.courseId:course', 'query.cohortId:cohort')
  ploAttainmentByCourse(
    @Query('courseId') courseId?: string,
    @Query('cohortId') cohortId?: string,
  ) {
    return this.reportsService.ploAttainmentByCourse({ courseId, cohortId });
  }

  @Get('plo-attainment-by-student')
  @Public()
  ploAttainmentByStudent(
    @Query('studentId') studentId?: string,
  ) {
    return this.reportsService.ploAttainmentByStudent(
      studentId,
      undefined,
    );
  }

  @Get('clo-attainment-by-student')
  @Can(READ, 'query.studentId:student')
  cloAttainmentByStudent(@Query('studentId') studentId: string) {
    return this.reportsService.cloAttainmentByStudent(studentId);
  }

  @Get('clo-attainment-matrix')
  @Can(READ, 'query.programId:program', 'query.cohortId:cohort')
  cloAttainmentMatrix(
    @Query('programId') programId?: string,
    @Query('cohortId') cohortId?: string,
  ) {
    return this.reportsService.cloAttainmentMatrix({ programId, cohortId });
  }

  @Get('program-plo-performance')
  @Can(READ, 'query.programId:program', 'query.cohortId:cohort')
  programPloPerformance(
    @Query('programId') programId?: string,
    @Query('cohortId') cohortId?: string,
  ) {
    return this.reportsService.programPloPerformance({ programId, cohortId });
  }
}
