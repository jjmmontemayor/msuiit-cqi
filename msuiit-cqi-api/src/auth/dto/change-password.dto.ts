import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { MIN_PASSWORD } from '../password';

export class ChangePasswordDto {
  // Not needed while the password is still the temporary one.
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @IsString()
  @MinLength(MIN_PASSWORD)
  @MaxLength(72)
  newPassword!: string;
}
