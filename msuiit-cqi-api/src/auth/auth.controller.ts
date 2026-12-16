import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Public, SignedIn } from './access';
import type { AuthUser } from './access.service';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user';
import { ChangePasswordDto } from './dto/change-password.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { LoginDto } from './dto/login.dto';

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
