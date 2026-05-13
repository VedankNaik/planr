import { Injectable, Logger } from "@nestjs/common";
import { createHmac } from "crypto";
import { WebhooksService } from "./webhooks.service";

// ── Constants ─────────────────────────────────────────────────────────────────

const MAX_RETRIES = 4;
const INITIAL_BACKOFF_MS = 1_000;

// ── Service ───────────────────────────────────────────────────────────────────

/**
 * Dispatches webhook events to registered endpoints.
 *
 * Delivery is fire-and-forget from the caller's perspective — the HTTP request
 * returns immediately. Each endpoint gets its own async delivery chain with
 * exponential backoff retries (up to 4 attempts: 1s, 2s, 4s, 8s).
 *
 * Note: When BullMQ is introduced (Task 18), replace the in-process retry loop
 * with a BullMQ job so retries survive server restarts.
 */
@Injectable()
export class WebhookDispatcherService {
  private readonly logger = new Logger(WebhookDispatcherService.name);

  constructor(private readonly webhooksService: WebhooksService) {}

  /**
   * Dispatch an event to all active, subscribed endpoints in the workspace.
   * Non-blocking — returns immediately, delivery happens in background.
   */
  dispatch(
    workspaceId: string,
    event: string,
    payload: Record<string, unknown>,
  ): void {
    // Fire-and-forget — do not await
    setImmediate(() => {
      void this.dispatchAsync(workspaceId, event, payload);
    });
  }

  private async dispatchAsync(
    workspaceId: string,
    event: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    let endpoints;
    try {
      endpoints = await this.webhooksService.findActiveEndpointsForEvent(
        workspaceId,
        event,
      );
    } catch (err) {
      this.logger.error(
        { workspaceId, event, err },
        "Failed to load webhook endpoints",
      );
      return;
    }

    if (endpoints.length === 0) return;

    const deliveries = endpoints.map((ep) =>
      this.deliverWithRetry(ep, event, payload, 0),
    );

    await Promise.allSettled(deliveries);
  }

  private async deliverWithRetry(
    endpoint: { id: string; url: string; secret: string },
    event: string,
    payload: Record<string, unknown>,
    attempt: number,
  ): Promise<void> {
    const body = JSON.stringify({ event, payload });
    const signature = this.sign(endpoint.secret, body);

    let responseStatus: number | null = null;
    let success = false;

    try {
      const response = await fetch(endpoint.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Planr-Event": event,
          "X-Planr-Signature": signature,
          "X-Planr-Delivery": `${endpoint.id}-${Date.now()}`,
        },
        body,
        // 10-second timeout
        signal: AbortSignal.timeout(10_000),
      });

      responseStatus = response.status;
      success = response.ok;
    } catch (err) {
      this.logger.warn(
        { endpointId: endpoint.id, event, attempt, err },
        "Webhook delivery network error",
      );
    }

    if (success) {
      await this.webhooksService.recordDelivery({
        endpointId: endpoint.id,
        event,
        payload,
        status: "success",
        responseStatus,
      });
      return;
    }

    // Retry with exponential backoff
    if (attempt < MAX_RETRIES) {
      const delay = INITIAL_BACKOFF_MS * Math.pow(2, attempt);
      this.logger.debug(
        { endpointId: endpoint.id, event, attempt, delay },
        "Retrying webhook delivery",
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
      return this.deliverWithRetry(endpoint, event, payload, attempt + 1);
    }

    // All retries exhausted — record failure
    this.logger.error(
      { endpointId: endpoint.id, event, responseStatus },
      "Webhook delivery failed after all retries",
    );
    await this.webhooksService.recordDelivery({
      endpointId: endpoint.id,
      event,
      payload,
      status: "failed",
      responseStatus,
    });
  }

  /**
   * HMAC-SHA256 signature: `sha256=<hex>` matching GitHub webhook format.
   * Receivers verify: `crypto.timingSafeEqual(expected, actual)`.
   */
  private sign(secret: string, body: string): string {
    const hmac = createHmac("sha256", secret);
    hmac.update(body, "utf8");
    return `sha256=${hmac.digest("hex")}`;
  }
}
