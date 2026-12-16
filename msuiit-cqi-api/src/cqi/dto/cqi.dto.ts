import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export const CQI_CYCLES = ['FIRST', 'SECOND', 'CONTINUOUS'] as const;
export type CqiCycle = (typeof CQI_CYCLES)[number];
const ISO_DATE_OR_BLANK = /^(\d{4}-\d{2}-\d{2})?$/;

export class CloBenchmarkDto {
  @IsUUID()
  cloId!: string;

  @IsInt()
  @Min(0)
  @Max(100)
  benchmarkScore!: number;

  @IsInt()
  @Min(0)
  @Max(100)
  targetPercentage!: number;
}

export class CqiActionDto {
  @IsOptional()
  @IsString()
  actionTaken?: string;

  @IsOptional()
  @IsString()
  issue?: string;

  @IsOptional()
  @IsString()
  suggestion?: string;

  @IsOptional()
  @IsString()
  outcomes?: string;
}

export class SaveCourseCqiDto {
  @IsIn(CQI_CYCLES)
  cycle!: CqiCycle;

  @IsOptional()
  @IsString()
  culminatingOutcome?: string;

  @IsOptional()
  @IsString()
  successFactors?: string;

  @IsOptional()
  @IsString()
  expectationsMet?: string;

  @IsOptional()
  @IsString()
  adjustments?: string;

  @IsOptional()
  @IsString()
  resources?: string;

  @IsOptional()
  @IsString()
  previousResults?: string;

  @IsOptional()
  @IsString()
  preparedBy?: string;

  @IsOptional()
  @IsString()
  endorsedBy?: string;

  @IsOptional()
  @IsString()
  approvedBy?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CloBenchmarkDto)
  benchmarks!: CloBenchmarkDto[];

  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CqiActionDto)
  actions!: CqiActionDto[];
}

export class ProgramOutcomeDto {
  @IsUUID()
  ploId!: string;

  @IsOptional()
  @IsString()
  analysis?: string;

  @IsOptional()
  @IsString()
  recommendation?: string;
}

// Fields left out keep their saved values.
export class SaveProgramCqiDto {
  @IsInt()
  @Min(1900)
  @Max(2200)
  startYear!: number;

  @IsInt()
  @Min(1900)
  @Max(2200)
  endYear!: number;

  @IsIn(CQI_CYCLES)
  cycle!: CqiCycle;

  @IsOptional()
  @IsString()
  previousChanges?: string;

  @IsOptional()
  @IsString()
  assessmentRevisions?: string;

  @IsOptional()
  @IsString()
  submittedBy?: string;

  @IsOptional()
  @IsString()
  reviewedBy?: string;

  @IsOptional()
  @IsString()
  approvedBy?: string;

  @IsOptional()
  @Matches(ISO_DATE_OR_BLANK)
  submittedDate?: string;

  @IsOptional()
  @Matches(ISO_DATE_OR_BLANK)
  reviewedDate?: string;

  @IsOptional()
  @Matches(ISO_DATE_OR_BLANK)
  approvedDate?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProgramOutcomeDto)
  outcomes?: ProgramOutcomeDto[];
}
