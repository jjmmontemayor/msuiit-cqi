import { Can, Public, READ, TEACH } from '../auth/access';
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
import { CourseOfferingsService } from './course-offerings.service';
import { CreateCourseOfferingDto } from './dto/create-course-offering.dto';
import { UpdateCourseOfferingDto } from './dto/update-course-offering.dto';

@Controller('course-offerings')
export class CourseOfferingsController {
  constructor(
    private readonly courseOfferingsService: CourseOfferingsService,
  ) {}

  @Post()
  @Can(TEACH, 'body.courseId:course')
  create(@Body() dto: CreateCourseOfferingDto) {
    return this.courseOfferingsService.create(dto);
  }

  @Get()
  @Can(READ, 'query.courseId:course')
  findAll(
    @Query('courseId') courseId?: string,
    @Query('academicTermId') academicTermId?: string,
    @Query('archived') archived?: string,
  ) {
    return this.courseOfferingsService.findAll({
      courseId,
      academicTermId,
      archived,
    });
  }

  // Every evidence reference used so far, to suggest when writing a new one.
  // Declared before ':id' so it is not read as an id.
  @Get('evidence-references')
  @Public()
  evidenceReferences() {
    return this.courseOfferingsService.evidenceReferences();
  }

  @Get(':id')
  @Can(READ, 'param.id:offering')
  findOne(@Param('id') id: string) {
    return this.courseOfferingsService.findOne(id);
  }

  @Patch(':id')
  @Can(TEACH, 'param.id:offering', 'body.courseId:course')
  update(@Param('id') id: string, @Body() dto: UpdateCourseOfferingDto) {
    return this.courseOfferingsService.update(id, dto);
  }

  @Delete(':id')
  @Can(TEACH, 'param.id:offering')
  remove(@Param('id') id: string) {
    return this.courseOfferingsService.remove(id);
  }
}
