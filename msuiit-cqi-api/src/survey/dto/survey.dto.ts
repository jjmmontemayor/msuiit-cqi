import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class SurveyItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  cloCode!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  text!: string;
}

export class CreateSurveyDto {
  @IsIn(['SPECIFIC', 'GENERIC'])
  type!: 'SPECIFIC' | 'GENERIC';

  // Only used by SPECIFIC surveys.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => SurveyItemDto)
  items?: SurveyItemDto[];
}

export class UpdateSurveyDto {
  @IsBoolean()
  isOpen!: boolean;
}

export class SubmitResponseDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(5, { each: true })
  ratings!: number[];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}
