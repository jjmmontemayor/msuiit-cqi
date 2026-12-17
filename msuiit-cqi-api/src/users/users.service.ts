import { randomBytes } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { SALT_ROUNDS } from '../auth/password';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto, ProgramRoleDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

// Never select passwordHash.
const SHOWN = {
  id: true,
  email: true,
  fullName: true,
  isActive: true,
  isAdmin: true,
  createdAt: true,
  lastLoginAt: true,
  lastLoginMethod: true,
  programRoles: { select: { programId: true, role: true } },
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('An account with that email already exists.');
    }
    return this.prisma.user.create({
      data: {
        email,
        fullName: dto.fullName,
        passwordHash: await bcrypt.hash(
          dto.password ?? randomBytes(32).toString('hex'),
          SALT_ROUNDS,
        ),
        isAdmin: dto.isAdmin ?? false,
        programRoles: { create: onePerProgram(dto.roles ?? []) },
      },
      select: SHOWN,
    });
  }

  findAll() {
    return this.prisma.user.findMany({
      select: SHOWN,
      orderBy: { fullName: 'asc' },
    });
  }

  async names() {
    const users = await this.prisma.user.findMany({
      where: { isActive: true },
      select: { fullName: true },
      orderBy: { fullName: 'asc' },
    });
    return [...new Set(users.map((u) => u.fullName))];
  }

  // Name and email of every active account, for picking a person (advisers).
  directory() {
    return this.prisma.user.findMany({
      where: { isActive: true },
      select: { fullName: true, email: true },
      orderBy: { fullName: 'asc' },
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: SHOWN,
    });
    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }
    return user;
  }

  async update(id: string, dto: UpdateUserDto) {
    const user = await this.findOne(id);
    const losesAdmin =
      user.isAdmin && (dto.isAdmin === false || dto.isActive === false);
    if (
      losesAdmin &&
      !(await this.prisma.user.count({
        where: { isAdmin: true, isActive: true, id: { not: id } },
      }))
    ) {
      throw new BadRequestException('This is the only admin account.');
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        fullName: dto.fullName,
        isActive: dto.isActive,
        isAdmin: dto.isAdmin,
        passwordHash: dto.password
          ? await bcrypt.hash(dto.password, SALT_ROUNDS)
          : undefined,
        programRoles: dto.roles
          ? { deleteMany: {}, create: onePerProgram(dto.roles) }
          : undefined,
      },
      select: SHOWN,
    });
  }
}

function onePerProgram(roles: ProgramRoleDto[]) {
  const byProgram = new Map(roles.map((r) => [r.programId, r.role]));
  return [...byProgram].map(([programId, role]) => ({ programId, role }));
}
