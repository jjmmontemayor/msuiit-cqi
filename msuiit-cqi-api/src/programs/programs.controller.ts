import { AnyProgram, CHAIR, Can, READ, Public } from '../auth/access';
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
} from '@nestjs/common';
import { ProgramsService } from './programs.service';
import { CreateProgramDto } from './dto/create-program.dto';
import { UpdateProgramDto } from './dto/update-program.dto';

@Controller('programs')
export class ProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  // Anyone who manages a program may start another; they become its chair.
  @Post()
  @AnyProgram(CHAIR)
  create(@Body() dto: CreateProgramDto, @CurrentUser() user: AuthUser) {
    return this.programsService.create(dto, user);
  }

  @Get()
  @Public()
  findAll() {
    return this.programsService.findAll(
      undefined,
    );
  }

  // Admin only (no access rule): setup progress of every program.
  @Get('setup-stats')
  setupStats() {
    return this.programsService.setupStats();
  }

  @Get(':id')
  @Can(READ, 'param.id:program')
  findOne(@Param('id') id: string) {
    return this.programsService.findOne(id);
  }

  @Patch(':id')
  @Can(CHAIR, 'param.id:program')
  update(@Param('id') id: string, @Body() dto: UpdateProgramDto) {
    return this.programsService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.programsService.remove(id);
  }
}
