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
import { CloPiMappingsService } from './clo-pi-mappings.service';
import { CreateCloPiMappingDto } from './dto/create-clo-pi-mapping.dto';
import { UpdateCloPiMappingDto } from './dto/update-clo-pi-mapping.dto';

@Controller('clo-pi-mappings')
export class CloPiMappingsController {
  constructor(private readonly cloPiMappingsService: CloPiMappingsService) {}

  @Post()
  @Can(CHAIR, 'body.piId:pi', 'body.cloId:clo', 'body.curriculumVersionId:curriculumVersion', 'body.mappingLevelId:mappingLevel')
  create(@Body() dto: CreateCloPiMappingDto) {
    return this.cloPiMappingsService.create(dto);
  }

  @Get()
  @Can(READ, 'query.cloId:clo', 'query.piId:pi', 'query.curriculumVersionId:curriculumVersion')
  findAll(
    @Query('cloId') cloId?: string,
    @Query('piId') piId?: string,
    @Query('curriculumVersionId') curriculumVersionId?: string,
  ) {
    return this.cloPiMappingsService.findAll({
      cloId,
      piId,
      curriculumVersionId,
    });
  }

  @Get(':id')
  @Can(READ, 'param.id:cloPiMapping')
  findOne(@Param('id') id: string) {
    return this.cloPiMappingsService.findOne(id);
  }

  @Patch(':id')
  @Can(CHAIR, 'param.id:cloPiMapping', 'body.piId:pi', 'body.cloId:clo', 'body.curriculumVersionId:curriculumVersion', 'body.mappingLevelId:mappingLevel')
  update(@Param('id') id: string, @Body() dto: UpdateCloPiMappingDto) {
    return this.cloPiMappingsService.update(id, dto);
  }

  @Delete(':id')
  @Can(CHAIR, 'param.id:cloPiMapping')
  remove(@Param('id') id: string) {
    return this.cloPiMappingsService.remove(id);
  }
}
