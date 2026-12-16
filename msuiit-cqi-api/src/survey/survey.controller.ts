import { Can, Public, SCORES, TEACH } from '../auth/access';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { SurveyService } from './survey.service';
import {
  CreateSurveyDto,
  SubmitResponseDto,
  UpdateSurveyDto,
} from './dto/survey.dto';

@Controller()
export class SurveyController {
  constructor(private readonly surveyService: SurveyService) {}

  @Get('course-offerings/:id/surveys')
  // Holds the survey links, so not open to viewers.
  @Can(SCORES, 'param.id:offering')
  list(@Param('id') id: string) {
    return this.surveyService.list(id);
  }

  @Post('course-offerings/:id/surveys')
  @Can(TEACH, 'param.id:offering')
  create(@Param('id') id: string, @Body() dto: CreateSurveyDto) {
    return this.surveyService.create(id, dto);
  }

  @Patch('surveys/:id')
  @Can(TEACH, 'param.id:survey')
  update(@Param('id') id: string, @Body() dto: UpdateSurveyDto) {
    return this.surveyService.update(id, dto);
  }

  @Delete('surveys/:id')
  @Can(TEACH, 'param.id:survey')
  remove(@Param('id') id: string) {
    return this.surveyService.remove(id);
  }

  @Get('survey-forms/:token')
  @Public()
  form(@Param('token') token: string) {
    return this.surveyService.form(token);
  }

  @Post('survey-forms/:token/responses')
  @Public()
  submit(@Param('token') token: string, @Body() dto: SubmitResponseDto) {
    return this.surveyService.submit(token, dto);
  }
}
