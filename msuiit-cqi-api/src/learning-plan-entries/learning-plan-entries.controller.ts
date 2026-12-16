import { Can, READ, TEACH } from '../auth/access';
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
import { LearningPlanEntriesService } from './learning-plan-entries.service';
import { CreateLearningPlanEntryDto } from './dto/create-learning-plan-entry.dto';
import { UpdateLearningPlanEntryDto } from './dto/update-learning-plan-entry.dto';

@Controller('learning-plan-entries')
export class LearningPlanEntriesController {
  constructor(
    private readonly learningPlanEntriesService: LearningPlanEntriesService,
  ) {}

  @Post()
  @Can(TEACH, 'body.courseOfferingId:offering')
  create(@Body() dto: CreateLearningPlanEntryDto) {
    return this.learningPlanEntriesService.create(dto);
  }

  @Get()
  @Can(READ, 'query.courseOfferingId:offering')
  findAll(@Query('courseOfferingId') courseOfferingId?: string) {
    return this.learningPlanEntriesService.findAll(courseOfferingId);
  }

  @Get(':id')
  @Can(READ, 'param.id:entry')
  findOne(@Param('id') id: string) {
    return this.learningPlanEntriesService.findOne(id);
  }

  @Patch(':id')
  @Can(TEACH, 'param.id:entry', 'body.courseOfferingId:offering')
  update(@Param('id') id: string, @Body() dto: UpdateLearningPlanEntryDto) {
    return this.learningPlanEntriesService.update(id, dto);
  }

  @Delete(':id')
  @Can(TEACH, 'param.id:entry')
  remove(@Param('id') id: string) {
    return this.learningPlanEntriesService.remove(id);
  }
}
