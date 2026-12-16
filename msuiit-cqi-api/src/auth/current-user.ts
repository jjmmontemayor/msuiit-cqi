import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthUser } from './access.service';

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthUser =>
    context.switchToHttp().getRequest().user,
);
