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
import { PerformanceIndicatorsService } from './performance-indicators.service';
import { CreatePerformanceIndicatorDto } from './dto/create-performance-indicator.dto';
import { ReorderPerformanceIndicatorsDto } from './dto/reorder-performance-indicators.dto';
import { UpdatePerformanceIndicatorDto } from './dto/update-performance-indicator.dto';

@Controller('performance-indicators')
export class PerformanceIndicatorsController {
  constructor(private readonly piService: PerformanceIndicatorsService) {}

  @Post()
  @Can(CHAIR, 'body.ploId:plo')
  create(@Body() dto: CreatePerformanceIndicatorDto) {
    return this.piService.create(dto);
  }

  @Post('reorder')
  @Can(CHAIR, 'body.ploId:plo')
  reorder(@Body() dto: ReorderPerformanceIndicatorsDto) {
    return this.piService.reorder(dto);
  }

  @Get()
  @Can(READ, 'query.ploId:plo')
  findAll(@Query('ploId') ploId?: string) {
    return this.piService.findAll(ploId);
  }

  @Get(':id')
  @Can(READ, 'param.id:pi')
  findOne(@Param('id') id: string) {
    return this.piService.findOne(id);
  }

  @Patch(':id')
  @Can(CHAIR, 'param.id:pi', 'body.ploId:plo')
  update(@Param('id') id: string, @Body() dto: UpdatePerformanceIndicatorDto) {
    return this.piService.update(id, dto);
  }

  @Delete(':id')
  @Can(CHAIR, 'param.id:pi')
  remove(@Param('id') id: string) {
    return this.piService.remove(id);
  }
}
