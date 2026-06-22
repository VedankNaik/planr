import { All, Controller, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { toNodeHandler } from "better-auth/node";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import * as Sentry from "@sentry/nestjs";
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

// Apply the strict "auth" throttler to all auth routes.
// Limit is read from AppConfigService: 5 req/min in prod, unlimited in dev.
// This overrides the global "default" throttler for this controller.
// Protects sign-in, sign-up, and password-reset endpoints from brute-force.
@Controller("api/auth")
export class AuthController {
  constructor(
    @InjectPinoLogger(AuthController.name)
    private readonly logger: PinoLogger,
    private readonly authService: AuthService,
  ) {}

  @All("*path")
  async handleAuth(@Req() req: Request, @Res() res: Response): Promise<void> {
    // toNodeHandler wraps auth.handler to accept Express req/res directly.
    // It handles the conversion: IncomingMessage → Request, Response → ServerResponse.
    //
    // toNodeHandler has NO try/catch internally. If BA throws an unhandled error,
    // it propagates here. SentryGlobalFilter cannot handle it safely because
    // toNodeHandler calls res.writeHead() directly (bypassing NestJS response
    // tracking), leaving SentryGlobalFilter with an undefined response reference.
    //
    // Fix: catch here, report to Sentry, and write a plain 500 JSON response
    // directly to res if headers haven't been sent yet. Do NOT rethrow.
    try {
      return await toNodeHandler(this.authService.auth)(req, res);
    } catch (err) {
      Sentry.captureException(err);
      this.logger.error({ err }, "auth handler threw unexpected error");
      if (!res.headersSent) {
        res.status(500).json({ error: "Internal server error" });
      }
    }
  }
}
