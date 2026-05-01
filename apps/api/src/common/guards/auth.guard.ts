import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { AuthService } from "../../auth/auth.service";

// ─── Learning: Guards in NestJS ───────────────────────────────────────────────
//
// Guards run before the route handler. `canActivate()` returns true (proceed)
// or false / throws (reject). We throw `UnauthorizedException` which NestJS
// converts to a 401 response automatically.
//
// `fromNodeHeaders(req.headers)` converts Node.js headers (plain object) to
// the Web API `Headers` object that BA's `getSession()` expects. BA reads the
// `Cookie` header to find the session token.
//
// After a successful session lookup, we attach `user` and `session` to the
// request object. The `@CurrentUser()` decorator (current-user.decorator.ts)
// then reads `req.user` in controller methods.

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();

    const session = await this.authService.auth.api.getSession({
      headers: fromNodeHeaders(request.headers),
    });

    if (!session) {
      throw new UnauthorizedException("No active session");
    }

    // Attach to request so @CurrentUser() and downstream guards can access it
    // without making another DB call.
    (request as Request & { user: unknown; session: unknown }).user =
      session.user;
    (request as Request & { user: unknown; session: unknown }).session =
      session.session;

    return true;
  }
}
