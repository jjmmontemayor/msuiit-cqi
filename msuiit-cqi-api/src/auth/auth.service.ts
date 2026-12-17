import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ProgramRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { open, seal } from './secret-box';
import { SALT_ROUNDS } from './password';

const MAX_FAILURES = 10;
const LOCK_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService implements OnApplicationBootstrap {
  // Failed sign-ins per email. Held in memory, so it resets on restart.
  private readonly failures = new Map<string, { count: number; at: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  // Creates the first admin from the environment, since only an admin can
  // create accounts. Does nothing once an admin exists.
  async onApplicationBootstrap() {
    if (await this.prisma.user.count({ where: { isAdmin: true } })) return;
    const email = this.config
      .get<string>('BOOTSTRAP_ADMIN_EMAIL')
      ?.trim()
      .toLowerCase();
    const password = this.config.get<string>('BOOTSTRAP_ADMIN_PASSWORD');
    const logger = new Logger(AuthService.name);
    // An account that already exists (for example one made by a first Google
    // sign-in) is just promoted; it needs no password here.
    const existing = email
      ? await this.prisma.user.findUnique({ where: { email } })
      : null;
    if (existing) {
      await this.prisma.user.update({
        where: { id: existing.id },
        data: { isAdmin: true, isActive: true },
      });
      logger.log(`Made ${email} an admin.`);
      return;
    }
    if (!email || !password || password.length < 12) {
      logger.warn(
        'No admin account. Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD (12+ characters) and restart.',
      );
      return;
    }
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    await this.prisma.user.upsert({
      where: { email },
      update: { isAdmin: true, isActive: true, passwordHash },
      create: { email, fullName: 'Administrator', passwordHash, isAdmin: true },
    });
    logger.log('Created the first admin account.');
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const recent = this.failures.get(email);
    const locked = recent && Date.now() - recent.at < LOCK_MS;
    if (locked && recent.count >= MAX_FAILURES) {
      throw new HttpException(
        'Too many failed sign-ins. Try again in 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.prisma.user.findUnique({ where: { email } });
    if (
      !user?.isActive ||
      !(await bcrypt.compare(dto.password, user.passwordHash))
    ) {
      this.failures.set(email, {
        count: (locked ? recent.count : 0) + 1,
        at: Date.now(),
      });
      throw new UnauthorizedException('Wrong email or password.');
    }
    this.failures.delete(email);
    await this.recordLogin(user.id, 'password');

    return { accessToken: await this.jwtService.signAsync({ sub: user.id }) };
  }

  // Signs in with a Google account of the university domain. The account has
  // to exist already: an admin adds people and gives them their roles.
  async googleLogin(credential: string) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    const domain = (
      this.config.get<string>('GOOGLE_ALLOWED_DOMAIN') ?? 'g.msuiit.edu.ph'
    ).toLowerCase();
    if (!clientId) {
      throw new HttpException(
        'Google sign-in is not set up.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    const denied = new UnauthorizedException(
      `Sign in with your @${domain} account.`,
    );

    let payload;
    try {
      const ticket = await new OAuth2Client(clientId).verifyIdToken({
        idToken: credential,
        audience: clientId,
      });
      payload = ticket.getPayload();
    } catch {
      throw denied;
    }
    const email = payload?.email?.toLowerCase();
    if (!email || !payload?.email_verified || !email.endsWith(`@${domain}`)) {
      throw denied;
    }

    let user = await this.prisma.user.findUnique({ where: { email } });
    if (!user && this.config.get<string>('GOOGLE_AUTO_CREATE') !== 'false') {
      user = await this.createFromGoogle(
        email,
        payload.name,
        randomBytes(9).toString('base64url'),
      );
    }
    if (!user?.isActive) throw denied;
    await this.recordLogin(user.id, 'google');
    return { accessToken: await this.jwtService.signAsync({ sub: user.id }) };
  }

  // Beta testing: the first Google sign-in makes the account, as chair of every
  // program (everything except managing users, which stays with admins). Set
  // GOOGLE_AUTO_CREATE=false to require an admin to add accounts instead. The
  // temporary password lets the person also sign in with email and password.
  private async createFromGoogle(
    email: string,
    name: string | undefined,
    temporaryPassword: string,
  ) {
    const programs = await this.prisma.program.findMany({
      select: { id: true },
    });
    return this.prisma.user.create({
      data: {
        email,
        fullName: name?.trim() || email.split('@')[0],
        passwordHash: await bcrypt.hash(temporaryPassword, SALT_ROUNDS),
        passwordIsTemporary: true,
        generatedPassword: seal(temporaryPassword, this.secret()),
        programRoles: {
          create: programs.map((p) => ({
            programId: p.id,
            role: ProgramRole.PROGRAM_CHAIR,
          })),
        },
      },
    });
  }

  private secret() {
    return this.config.getOrThrow<string>('JWT_SECRET');
  }

  async getProfile(userId: string) {
    const [user, colleges, departments] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      this.prisma.college.findMany({
        select: { id: true, code: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.department.findMany({
        select: { id: true, code: true, name: true, collegeId: true },
        orderBy: { name: 'asc' },
      }),
    ]);
    return {
      fullName: user.fullName,
      email: user.email,
      collegeId: user.collegeId,
      departmentId: user.departmentId,
      colleges,
      departments,
      // Only while it is still the generated one.
      generatedPassword:
        user.passwordIsTemporary && user.generatedPassword
          ? open(user.generatedPassword, this.secret())
          : null,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const collegeId = dto.collegeId || null;
    const departmentId = dto.departmentId || null;
    if (departmentId) {
      const department = await this.prisma.department.findUnique({
        where: { id: departmentId },
      });
      if (!department || department.collegeId !== collegeId) {
        throw new BadRequestException(
          'Pick a department of the selected college.',
        );
      }
    }
    if (collegeId) {
      await this.prisma.college.findUniqueOrThrow({ where: { id: collegeId } });
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { collegeId, departmentId },
    });
  }

  private recordLogin(userId: string, method: 'google' | 'password') {
    return this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date(), lastLoginMethod: method },
    });
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    // Someone who has only ever signed in with Google may set a password
    // without knowing the temporary one; everyone else proves the current one.
    if (
      !user.passwordIsTemporary &&
      !(
        dto.currentPassword &&
        (await bcrypt.compare(dto.currentPassword, user.passwordHash))
      )
    ) {
      throw new BadRequestException('Your current password is not correct.');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await bcrypt.hash(dto.newPassword, SALT_ROUNDS),
        passwordIsTemporary: false,
        generatedPassword: null,
      },
    });
  }
}
