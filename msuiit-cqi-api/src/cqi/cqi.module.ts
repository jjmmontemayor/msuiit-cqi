import { Module } from '@nestjs/common';
import { SyllabusModule } from '../syllabus/syllabus.module';
import { CqiController } from './cqi.controller';
import { CqiService } from './cqi.service';
import { SurveyModule } from '../survey/survey.module';

@Module({
  imports: [SyllabusModule, SurveyModule],
  controllers: [CqiController],
  providers: [CqiService],
})
export class CqiModule {}
