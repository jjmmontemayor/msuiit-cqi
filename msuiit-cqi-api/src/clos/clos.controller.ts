import { CHAIR, Can, READ } from '../auth/access';
import type { AuthUser } from '../auth/access.service';
import { CurrentUser } from '../auth/current-user';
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
import { ClosService } from './clos.service';
import { CreateCloDto } from './dto/create-clo.dto';
import { UpdateCloDto } from './dto/update-clo.dto';
import { DuplicateCloDto } from './dto/duplicate-clo.dto';

@Controller('clos')
export class ClosController {
  constructor(private readonly closService: ClosService) {}

  @Post()
  @Can(CHAIR, 'body.courseId:course', 'body.curriculumVersionId:curriculumVersion')
  create(@Body() dto: CreateCloDto) {
    return this.closService.create(dto);
  }

  @Get()
  @Can(READ, 'query.courseId:course', 'query.curriculumVersionId:curriculumVersion')
  findAll(
    @Query('courseId') courseId?: string,
    @Query('curriculumVersionId') curriculumVersionId?: string,
  ) {
    return this.closService.findAll(courseId, curriculumVersionId);
  }

  @Get(':id')
  @Can(READ, 'param.id:clo')
  findOne(@Param('id') id: string) {
    return this.closService.findOne(id);
  }

  @Patch(':id')
  @Can(CHAIR, 'param.id:clo', 'body.courseId:course', 'body.curriculumVersionId:curriculumVersion')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCloDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.closService.update(id, dto, user);
  }

  @Delete(':id')
  @Can(CHAIR, 'param.id:clo')
  remove(@Param('id') id: string) {
    return this.closService.remove(id);
  }

  @Post(':id/duplicate')
  @Can(CHAIR, 'param.id:clo', 'body.curriculumVersionId:curriculumVersion')
  duplicate(@Param('id') id: string, @Body() dto: DuplicateCloDto) {
    return this.closService.duplicateToVersion(id, dto);
  }
}
