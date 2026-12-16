import { CHAIR, Can, Public } from '../auth/access';
import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { CohortAdvisersService } from './cohort-advisers.service';
import { CreateCohortAdviserDto } from './dto/create-cohort-adviser.dto';

@Controller('cohort-advisers')
export class CohortAdvisersController {
  constructor(private readonly cohortAdvisersService: CohortAdvisersService) {}

  @Post()
  @Can(CHAIR, 'body.cohortId:cohort', 'body.facultyId:faculty')
  create(@Body() dto: CreateCohortAdviserDto) {
    return this.cohortAdvisersService.create(dto);
  }

  @Get()
  @Public()
  findAll(
    @Query('cohortId') cohortId?: string,
  ) {
    return this.cohortAdvisersService.findAll(cohortId, undefined);
  }

  @Delete(':id')
  @Can(CHAIR, 'param.id:cohortAdviser')
  remove(@Param('id') id: string) {
    return this.cohortAdvisersService.remove(id);
  }
}
