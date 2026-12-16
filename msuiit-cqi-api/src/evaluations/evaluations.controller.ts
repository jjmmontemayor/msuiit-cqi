import { Can, READ, Public, TEACH } from '../auth/access';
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
import { EvaluationsService } from './evaluations.service';
import { CreateEvaluationDto } from './dto/create-evaluation.dto';
import { UpdateEvaluationDto } from './dto/update-evaluation.dto';

@Controller('evaluations')
export class EvaluationsController {
  constructor(private readonly evaluationsService: EvaluationsService) {}

  @Post()
  @Can(TEACH, 'body.piId:pi', 'body.cohortId:cohort')
  create(@Body() dto: CreateEvaluationDto) {
    return this.evaluationsService.create(dto);
  }

  @Get()
  @Public()
  findAll(
    @Query('piId') piId?: string,
    @Query('cohortId') cohortId?: string,
  ) {
    return this.evaluationsService.findAll({
      piId,
      cohortId,
      programIds: undefined,
    });
  }

  @Get(':id')
  @Can(READ, 'param.id:evaluation')
  findOne(@Param('id') id: string) {
    return this.evaluationsService.findOne(id);
  }

  @Patch(':id')
  @Can(TEACH, 'param.id:evaluation', 'body.piId:pi', 'body.cohortId:cohort')
  update(@Param('id') id: string, @Body() dto: UpdateEvaluationDto) {
    return this.evaluationsService.update(id, dto);
  }

  @Delete(':id')
  @Can(TEACH, 'param.id:evaluation')
  remove(@Param('id') id: string) {
    return this.evaluationsService.remove(id);
  }
}
