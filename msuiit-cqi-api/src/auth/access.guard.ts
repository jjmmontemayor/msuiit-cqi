import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ProgramRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Kind, Rule, RULE } from './access';
import { AccessService, AuthUser, NO_ACCESS } from './access.service';

type Source = 'param' | 'query' | 'body';

// Applied to every route: signed in unless marked public, then authorised by
// the handler's rule.
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const rule = this.reflector.getAllAndOverride<Rule | undefined>(RULE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (rule?.type === 'public') return true;

    const req = context.switchToHttp().getRequest();

    // Anyone may view: a read that every program role can make needs no
    // account. Editing, and anything a role is withheld from, still does.
    if (
      ['GET', 'HEAD'].includes(req.method) &&
      (rule?.type === 'scoped' || rule?.type === 'anyProgram') &&
      rule.roles.includes(ProgramRole.VIEWER)
    ) {
      return true;
    }
    const user = await this.authenticate(req.headers.authorization);
    req.user = user;

    if (user.isAdmin || rule?.type === 'signedIn') return true;
    if (!rule) throw new ForbiddenException(NO_ACCESS);
    if (rule.type === 'anyProgram') {
      if (this.access.has(user, rule.roles)) return true;
      throw new ForbiddenException(NO_ACCESS);
    }

    const sources = { param: req.params, query: req.query, body: req.body };
    const refs = rule.refs.map((ref): [Kind, string | undefined] => {
      const [path, kind] = ref.split(':') as [string, Kind];
      const [source, key] = path.split('.') as [Source, string];
      const value: unknown = sources[source]?.[key];
      // A repeated query key arrives as an array, which no rule can vouch for.
      if (value != null && typeof value !== 'string') {
        throw new ForbiddenException(NO_ACCESS);
      }
      return [kind, value ?? undefined];
    });
    await this.access.require(user, rule.roles, refs);
    return true;
  }

  // Reads the account on each request so that disabling it or changing its
  // roles takes effect at once.
  private async authenticate(header?: string): Promise<AuthUser> {
    const expired = new UnauthorizedException('Please sign in.');
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw expired;
    let sub: string;
    try {
      ({ sub } = await this.jwt.verifyAsync<{ sub: string }>(token));
    } catch {
      throw expired;
    }
    const user = await this.prisma.user.findUnique({
      where: { id: sub },
      include: { programRoles: { select: { programId: true, role: true } } },
    });
    if (!user?.isActive) throw expired;
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      isAdmin: user.isAdmin,
      passwordIsTemporary: user.passwordIsTemporary,
      programRoles: user.programRoles,
    };
  }
}
