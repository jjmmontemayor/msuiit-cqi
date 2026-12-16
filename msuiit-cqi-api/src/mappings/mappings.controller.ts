import { CHAIR, Can, READ } from '../auth/access';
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
import { MappingsService } from './mappings.service';
import { CreateMappingDto } from './dto/create-mapping.dto';
import { UpdateMappingDto } from './dto/update-mapping.dto';

@Controller('mappings')
export class MappingsController {
  constructor(private readonly mappingsService: MappingsService) {}

  @Post()
  @Can(CHAIR, 'body.ploId:plo', 'body.cloId:clo', 'body.curriculumVersionId:curriculumVersion', 'body.mappingLevelId:mappingLevel')
  create(@Body() dto: CreateMappingDto) {
    return this.mappingsService.create(dto);
  }

  @Get()
  @Can(READ, 'query.cloId:clo', 'query.ploId:plo', 'query.courseId:course', 'query.curriculumVersionId:curriculumVersion')
  findAll(
    @Query('cloId') cloId?: string,
    @Query('ploId') ploId?: string,
    @Query('courseId') courseId?: string,
    @Query('curriculumVersionId') curriculumVersionId?: string,
  ) {
    return this.mappingsService.findAll({
      cloId,
      ploId,
      courseId,
      curriculumVersionId,
    });
  }

  @Get(':id')
  @Can(READ, 'param.id:mapping')
  findOne(@Param('id') id: string) {
    return this.mappingsService.findOne(id);
  }

  @Patch(':id')
  @Can(CHAIR, 'param.id:mapping', 'body.ploId:plo', 'body.cloId:clo', 'body.curriculumVersionId:curriculumVersion', 'body.mappingLevelId:mappingLevel')
  update(@Param('id') id: string, @Body() dto: UpdateMappingDto) {
    return this.mappingsService.update(id, dto);
  }

  @Delete(':id')
  @Can(CHAIR, 'param.id:mapping')
  remove(@Param('id') id: string) {
    return this.mappingsService.remove(id);
  }
}
