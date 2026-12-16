import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class UpsertOfferingCloDto {
  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  weight?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  taxonomy?: string | null;

  @IsOptional()
  @IsString()
  evidenceReference?: string | null;
}

export class TaskCloDto {
  @IsUUID()
  cloId!: string;

  // Share of the task's max score that belongs to this CLO.
  @IsInt()
  @Min(0)
  @Max(1000)
  points!: number;

  // The task's weight within this CLO's score, in percent.
  @IsInt()
  @Min(0)
  @Max(100)
  weight!: number;
}

// One CLO's part of a shared task, edited on its own.
export class UpdateTaskCloDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  points?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  weight?: number;
}

export class SetTaskClosDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => TaskCloDto)
  clos!: TaskCloDto[];
}

export class CreateAssessmentTaskDto {
  @IsOptional()
  @IsUUID()
  cloId?: string | null;

  @IsOptional()
  @IsUUID()
  learningPlanEntryId?: string | null;

  @IsOptional()
  @IsBoolean()
  included?: boolean;

  @IsString()
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  weight?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxScore?: number;
}

export class UpdateAssessmentTaskDto {
  @IsOptional()
  @IsUUID()
  cloId?: string | null;

  // The learning plan week this assessment belongs to; null to unlink.
  @IsOptional()
  @IsUUID()
  learningPlanEntryId?: string | null;

  @IsOptional()
  @IsBoolean()
  included?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  weight?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxScore?: number;
}

export class SetAlignmentDto {
  @IsUUID()
  cloId!: string;

  @IsUUID()
  ploId!: string;

  // A level display code, '' for a deliberate blank, null to use the program mapping.
  @IsOptional()
  @IsString()
  @MaxLength(20)
  levelCode?: string | null;
}
