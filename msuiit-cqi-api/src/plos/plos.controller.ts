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
import { PlosService } from './plos.service';
import { CreatePloDto } from './dto/create-plo.dto';
import { ReorderPlosDto } from './dto/reorder-plos.dto';
import { UpdatePloDto } from './dto/update-plo.dto';

@Controller('plos')
export class PlosController {
  constructor(private readonly plosService: PlosService) {}

  @Post()
  @Can(CHAIR, 'body.programId:program')
  create(@Body() dto: CreatePloDto) {
    return this.plosService.create(dto);
  }

  @Post('reorder')
  @Can(CHAIR, 'body.programId:program')
  reorder(@Body() dto: ReorderPlosDto) {
    return this.plosService.reorder(dto);
  }

  @Get()
  @Can(READ, 'query.programId:program')
  findAll(@Query('programId') programId?: string) {
    return this.plosService.findAll(programId);
  }

  @Get(':id')
  @Can(READ, 'param.id:plo')
  findOne(@Param('id') id: string) {
    return this.plosService.findOne(id);
  }

  @Patch(':id')
  @Can(CHAIR, 'param.id:plo', 'body.programId:program')
  update(@Param('id') id: string, @Body() dto: UpdatePloDto) {
    return this.plosService.update(id, dto);
  }

  @Delete(':id')
  @Can(CHAIR, 'param.id:plo')
  remove(@Param('id') id: string) {
    return this.plosService.remove(id);
  }
}
