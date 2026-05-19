import { Injectable } from "@nestjs/common";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { WebhooksService } from "./webhooks.service";
import { QUEUE_NAMES, type WebhookJobPayload } from "../queue/queue.constants";

// ── Service ───────────────────────────────────────────────────────────────────
//
// Dispatches webhook events to registered endpoints via BullMQ.
//
// Callers are fire-and-forget — this method enqueues one job per active
// endpoint and returns immediately. BullMQ handles delivery + retries
// (4 attempts, exponential backoff: 1s, 2s, 4s, 8s).

@Injectable()
export class WebhookDispatcherService {
  constructor(
    @InjectPinoLogger(WebhookDispatcherService.name)
    private readonly logger: PinoLogger,
    private readonly webhooksService: WebhooksService,
    @InjectQueue(QUEUE_NAMES.WEBHOOK)
    private readonly webhookQueue: Queue<WebhookJobPayload>,
  ) {}

  /**
   * Enqueue delivery jobs for all active endpoints subscribed to this event.
   * Non-blocking — returns immediately, delivery happens in background workers.
   */
  dispatch(
    workspaceId: string,
    event: string,
    payload: Record<string, unknown>,
  ): void {
    // Fire-and-forget — do not await
    void this.enqueueDeliveries(workspaceId, event, payload);
  }

  private async enqueueDeliveries(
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

    const jobs = endpoints.map((ep) => ({
      name: `${event}:${ep.id}`,
      data: {
        endpointId: ep.id,
        url: ep.url,
        secret: ep.secret,
        event,
        payload,
      } satisfies WebhookJobPayload,
    }));

    await this.webhookQueue.addBulk(jobs);

    this.logger.debug(
      { workspaceId, event, endpointCount: jobs.length },
      "Webhook delivery jobs enqueued",
    );
  }
}
