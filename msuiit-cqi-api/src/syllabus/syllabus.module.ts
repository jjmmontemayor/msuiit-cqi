import { Module } from '@nestjs/common';
import { SyllabusService } from './syllabus.service';
import { SyllabusController } from './syllabus.controller';
import { SyllabusPdfImportService } from './pdf-import/pdf-import.service';

@Module({
  controllers: [SyllabusController],
  providers: [SyllabusService, SyllabusPdfImportService],
  exports: [SyllabusService],
})
export class SyllabusModule {}
