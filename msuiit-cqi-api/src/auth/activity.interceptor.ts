import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from './access.service';

// Remembers who last changed each program, once a change has gone through.
@Injectable()
export class ActivityInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<{
      user?: AuthUser;
      touchedPrograms?: string[];
    }>();
    return next.handle().pipe(
      tap(() => {
        const user = req.user;
        const programs = req.touchedPrograms;
        if (!user || !programs?.length) return;
        void Promise.all(
          programs.map((programId) =>
            this.prisma.programActivity.upsert({
              where: { programId },
              create: { programId, userId: user.id, userName: user.fullName },
              update: { userId: user.id, userName: user.fullName, at: new Date() },
            }),
          ),
        ).catch(() => undefined);
      }),
    );
  }
}
