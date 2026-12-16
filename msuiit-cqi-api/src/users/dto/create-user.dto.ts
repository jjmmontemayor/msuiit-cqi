import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ProgramRole } from '@prisma/client';
import { MIN_PASSWORD } from '../../auth/password';

export class ProgramRoleDto {
  @IsUUID()
  programId!: string;

  // ADMIN is the isAdmin flag, not a per-program role.
  @IsIn(['PROGRAM_CHAIR', 'FACULTY', 'STAFF', 'VIEWER'])
  role!: ProgramRole;
}

export class CreateUserDto {
  @IsEmail()
  email!: string;

  // Leave out for an account that signs in with Google only.
  @IsOptional()
  @IsString()
  @MinLength(MIN_PASSWORD)
  @MaxLength(72)
  password?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  fullName!: string;

  @IsOptional()
  @IsBoolean()
  isAdmin?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProgramRoleDto)
  roles?: ProgramRoleDto[];
}
