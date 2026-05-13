import { All, Controller, Req, Res } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { toNodeHandler } from "better-auth/node";
import { AuthService } from "./auth.service";

// ─── Learning: How BA integrates with NestJS ─────────────────────────────────
//
// BA is framework-agnostic at its core — `auth.handler` speaks Web API
// (Fetch-style Request/Response). NestJS runs on Express which uses Node.js
// IncomingMessage/ServerResponse. `toNodeHandler` bridges the two worlds.
//
// All requests to /api/auth/** (sign in, sign up, OAuth callback, sign out,
// session check, etc.) are forwarded verbatim to BA's handler. We don't need
// to define individual routes — BA handles routing internally.
//
// Route pattern: NestJS @All("*path") matches any HTTP method and any sub-path.
// The route is registered at "/api/auth" prefix via the AuthModule.

// Apply the strict "auth" throttler (5 req/min per IP) to all auth routes.
// This overrides the global "default" throttler (100 req/min) for this controller.
// Protects sign-in, sign-up, and password-reset endpoints from brute-force.
@Throttle({ auth: { ttl: 60_000, limit: 5 } })
@Controller("api/auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @All("*path")
  async handleAuth(@Req() req: Request, @Res() res: Response): Promise<void> {
    // toNodeHandler wraps auth.handler to accept Express req/res directly.
    // It handles the conversion: IncomingMessage → Request, Response → ServerResponse.
    return toNodeHandler(this.authService.auth)(req, res);
  }
}
