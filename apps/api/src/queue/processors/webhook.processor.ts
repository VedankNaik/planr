import { Processor, WorkerHost, OnWorkerEvent } from "@nestjs/bullmq";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { Job } from "bullmq";
import { createHmac } from "crypto";
import { db, webhookDeliveries } from "@planr/db";
import { QUEUE_NAMES, type WebhookJobPayload } from "../queue.constants";

// ── Processor ─────────────────────────────────────────────────────────────────
//
// Each job = one delivery attempt for one endpoint.
// BullMQ handles retries with exponential backoff (configured at enqueue time).
// We record a delivery row only on success or final failure — not on each retry.

@Processor(QUEUE_NAMES.WEBHOOK)
export class WebhookProcessor extends WorkerHost {
  constructor(
    @InjectPinoLogger(WebhookProcessor.name)
    private readonly logger: PinoLogger,
  ) {
    super();
  }

  async process(
    job: Job<WebhookJobPayload>,
  ): Promise<{ responseStatus: number | null }> {
    const { endpointId, url, secret, event, payload } = job.data;
    const body = JSON.stringify({ event, payload });
    const signature = this.sign(secret, body);

    let responseStatus: number | null = null;

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Planr-Event": event,
          "X-Planr-Signature": signature,
          "X-Planr-Delivery": `${endpointId}-${Date.now()}`,
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });

      responseStatus = response.status;

      if (response.ok) {
        await db.insert(webhookDeliveries).values({
          endpointId,
          event,
          payload,
          status: "success",
          responseStatus,
        });
        this.logger.debug(
          { endpointId, event },
          "Webhook delivered successfully",
        );
        return { responseStatus };
      }

      // Non-2xx response — throw to trigger BullMQ retry
      throw new Error(`HTTP ${responseStatus}`);
    } catch (err) {
      this.logger.debug(
        { endpointId, event, attempt: job.attemptsMade, err },
        "Webhook delivery attempt failed",
      );
      // Attach responseStatus to the error so onFailed can use it
      (err as Error & { responseStatus?: number | null }).responseStatus =
        responseStatus;
      throw err;
    }
  }

  @OnWorkerEvent("failed")
  async onFailed(
    job: Job<WebhookJobPayload>,
    err: Error & { responseStatus?: number | null },
  ): Promise<void> {
    const maxAttempts = job.opts.attempts ?? 1;
    const isFinalFailure = job.attemptsMade >= maxAttempts;

    if (!isFinalFailure) return; // intermediate retry — don't record yet

    this.logger.error(
      {
        endpointId: job.data.endpointId,
        event: job.data.event,
        err: err.message,
      },
      "Webhook delivery exhausted all retries",
    );

    await db.insert(webhookDeliveries).values({
      endpointId: job.data.endpointId,
      event: job.data.event,
      payload: job.data.payload,
      status: "failed",
      responseStatus: err.responseStatus ?? null,
    });
  }

  private sign(secret: string, body: string): string {
    const hmac = createHmac("sha256", secret);
    hmac.update(body, "utf8");
    return `sha256=${hmac.digest("hex")}`;
  }
}
