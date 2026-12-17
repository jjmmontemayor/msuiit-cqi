import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { Public, SignedIn } from './access';
import type { AuthUser } from './access.service';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user';
import { ChangePasswordDto } from './dto/change-password.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Public()
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('google')
  @Public()
  google(@Body() dto: GoogleLoginDto) {
    return this.authService.googleLogin(dto.credential);
  }

  @Get('me')
  @SignedIn()
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Get('profile')
  @SignedIn()
  profile(@CurrentUser() user: AuthUser) {
    return this.authService.getProfile(user.id);
  }

  @Patch('profile')
  @SignedIn()
  @HttpCode(204)
  async updateProfile(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProfileDto,
  ) {
    await this.authService.updateProfile(user.id, dto);
  }

  @Post('change-password')
  @SignedIn()
  @HttpCode(204)
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user.id, dto);
  }
}
