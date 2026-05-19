import { Injectable } from "@nestjs/common";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { Resend } from "resend";
import { AppConfigService } from "../config/app-config.service";
import {
  renderTemplate,
  EMAIL_TEMPLATES,
  type EmailTemplateName,
} from "./templates/index";

const FROM_ADDRESS = "Planr <noreply@planr.dev>";

@Injectable()
export class EmailService {
  private readonly resend: Resend | null;

  constructor(
    @InjectPinoLogger(EmailService.name)
    private readonly logger: PinoLogger,
    private readonly config: AppConfigService,
  ) {
    const apiKey = config.resendApiKey;
    this.resend = apiKey ? new Resend(apiKey) : null;

    if (!apiKey) {
      this.logger.warn(
        "RESEND_API_KEY not set — emails will be logged but not sent",
      );
    }
  }

  // ── Low-level send ─────────────────────────────────────────────────────────

  async sendRaw(to: string, subject: string, html: string): Promise<void> {
    if (!this.resend) {
      this.logger.debug({ to, subject }, "[Email] (not sent — no API key)");
      return;
    }

    const { error } = await this.resend.emails.send({
      from: FROM_ADDRESS,
      to,
      subject,
      html,
    });

    if (error) {
      this.logger.error({ to, subject, error }, "Resend delivery failed");
      throw new Error(`Resend error: ${error.message}`);
    }

    this.logger.debug({ to, subject }, "Email sent");
  }

  // ── Template send ──────────────────────────────────────────────────────────

  async sendTemplate(
    to: string,
    template: EmailTemplateName,
    data: Record<string, unknown>,
  ): Promise<void> {
    const rendered = renderTemplate(template, data);
    if (!rendered) {
      this.logger.warn({ template }, "Unknown email template — skipping");
      return;
    }
    await this.sendRaw(to, rendered.subject, rendered.html);
  }

  // ── Convenience methods (used by AuthService + processors) ────────────────

  async sendVerificationEmail(to: string, url: string): Promise<void> {
    await this.sendTemplate(to, EMAIL_TEMPLATES.EMAIL_VERIFICATION, {
      verificationUrl: url,
    });
  }

  async sendPasswordResetEmail(to: string, url: string): Promise<void> {
    await this.sendTemplate(to, EMAIL_TEMPLATES.PASSWORD_RESET, {
      resetUrl: url,
    });
  }
}
