import { IsOptional, IsString } from 'class-validator';

export class UpdateProfileDto {
  // Ids of a college and one of its departments; empty clears the choice.
  @IsOptional()
  @IsString()
  collegeId?: string;

  @IsOptional()
  @IsString()
  departmentId?: string;
}
