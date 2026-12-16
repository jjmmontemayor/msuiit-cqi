import { IsString, MaxLength } from 'class-validator';

export class GoogleLoginDto {
  // The ID token Google gives the browser after a sign-in.
  @IsString()
  @MaxLength(4096)
  credential!: string;
}
