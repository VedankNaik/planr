import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { User } from "@planr/db";

// ─── Learning: Param Decorators ───────────────────────────────────────────────
//
// `createParamDecorator` creates a custom argument decorator. When a controller
// method parameter is annotated with @CurrentUser(), NestJS calls this factory
// with the execution context and injects the return value as the argument.
//
// Usage in a controller:
//   @Get("me")
//   @UseGuards(AuthGuard)
//   getMe(@CurrentUser() user: User) {
//     return user;
//   }
//
// AuthGuard must run first (it sets req.user). If you forget @UseGuards(AuthGuard),
// req.user will be undefined and you'll get a runtime error.

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): User => {
    const request = ctx.switchToHttp().getRequest();
    return request.user as User;
  },
);
