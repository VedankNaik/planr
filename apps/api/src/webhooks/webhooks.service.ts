import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  db,
  workspaces,
  webhookEndpoints,
  webhookDeliveries,
  type WebhookEndpoint,
  type WebhookDelivery,
} from "@planr/db";
import { eq, and, desc } from "drizzle-orm";
import type {
  CreateWebhookEndpoint,
  UpdateWebhookEndpoint,
} from "@planr/schemas";

// ── Serialised DTOs ────────────────────────────────────────────────────────────

export type WebhookEndpointDto = {
  id: string;
  workspaceId: string;
  url: string;
  events: string[];
  isActive: boolean;
  createdAt: string;
};

export type WebhookDeliveryDto = {
  id: string;
  endpointId: string;
  event: string;
  payload: Record<string, unknown>;
  status: "pending" | "success" | "failed";
  responseStatus: number | null;
  createdAt: string;
};

function serializeEndpoint(row: WebhookEndpoint): WebhookEndpointDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    url: row.url,
    events: row.events,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
  };
}

function serializeDelivery(row: WebhookDelivery): WebhookDeliveryDto {
  return {
    id: row.id,
    endpointId: row.endpointId,
    event: row.event,
    payload: row.payload as Record<string, unknown>,
    status: row.status,
    responseStatus: row.responseStatus ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

// ── Service ───────────────────────────────────────────────────────────────────

@Injectable()
export class WebhooksService {
  // ── Helpers ────────────────────────────────────────────────────────────────

  private async resolveWorkspace(slug: string): Promise<{ id: string }> {
    const [workspace] = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.slug, slug))
      .limit(1);
    if (!workspace)
      throw new NotFoundException(`Workspace "${slug}" not found`);
    return workspace;
  }

  private async resolveEndpoint(
    workspaceId: string,
    webhookId: string,
  ): Promise<WebhookEndpoint> {
    const [endpoint] = await db
      .select()
      .from(webhookEndpoints)
      .where(
        and(
          eq(webhookEndpoints.id, webhookId),
          eq(webhookEndpoints.workspaceId, workspaceId),
        ),
      )
      .limit(1);
    if (!endpoint) throw new NotFoundException("Webhook endpoint not found");
    return endpoint;
  }

  // ── List endpoints ─────────────────────────────────────────────────────────

  async list(workspaceSlug: string): Promise<WebhookEndpointDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);

    const rows = await db
      .select()
      .from(webhookEndpoints)
      .where(eq(webhookEndpoints.workspaceId, workspace.id))
      .orderBy(desc(webhookEndpoints.createdAt));

    return rows.map(serializeEndpoint);
  }

  // ── Create endpoint ────────────────────────────────────────────────────────

  async create(
    workspaceSlug: string,
    body: CreateWebhookEndpoint,
  ): Promise<WebhookEndpointDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);

    const [created] = await db
      .insert(webhookEndpoints)
      .values({
        workspaceId: workspace.id,
        url: body.url,
        secret: body.secret,
        events: body.events,
      })
      .returning();

    if (!created) throw new Error("Failed to create webhook endpoint");
    return serializeEndpoint(created);
  }

  // ── Update endpoint ────────────────────────────────────────────────────────

  async update(
    workspaceSlug: string,
    webhookId: string,
    body: UpdateWebhookEndpoint,
  ): Promise<WebhookEndpointDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveEndpoint(workspace.id, webhookId);

    const patch: Partial<typeof webhookEndpoints.$inferInsert> = {};
    if (body.url !== undefined) patch.url = body.url;
    if (body.events !== undefined) patch.events = body.events;
    if (body.isActive !== undefined) patch.isActive = body.isActive;

    const [updated] = await db
      .update(webhookEndpoints)
      .set(patch)
      .where(eq(webhookEndpoints.id, webhookId))
      .returning();

    if (!updated) throw new NotFoundException("Webhook endpoint not found");
    return serializeEndpoint(updated);
  }

  // ── Delete endpoint ────────────────────────────────────────────────────────

  async delete(workspaceSlug: string, webhookId: string): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveEndpoint(workspace.id, webhookId);
    await db.delete(webhookEndpoints).where(eq(webhookEndpoints.id, webhookId));
  }

  // ── List deliveries ────────────────────────────────────────────────────────

  async listDeliveries(
    workspaceSlug: string,
    webhookId: string,
    page: number,
    pageSize: number,
  ): Promise<WebhookDeliveryDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveEndpoint(workspace.id, webhookId);

    const offset = (page - 1) * pageSize;
    const rows = await db
      .select()
      .from(webhookDeliveries)
      .where(eq(webhookDeliveries.endpointId, webhookId))
      .orderBy(desc(webhookDeliveries.createdAt))
      .limit(pageSize)
      .offset(offset);

    return rows.map(serializeDelivery);
  }

  // ── Internal: find active endpoints for event ──────────────────────────────

  async findActiveEndpointsForEvent(
    workspaceId: string,
    event: string,
  ): Promise<WebhookEndpoint[]> {
    const rows = await db
      .select()
      .from(webhookEndpoints)
      .where(
        and(
          eq(webhookEndpoints.workspaceId, workspaceId),
          eq(webhookEndpoints.isActive, true),
        ),
      );

    // Filter by event subscription (events is an array in DB)
    return rows.filter((ep) => ep.events.includes(event));
  }

  // ── Internal: record delivery result ──────────────────────────────────────

  async recordDelivery(entry: {
    endpointId: string;
    event: string;
    payload: Record<string, unknown>;
    status: "success" | "failed";
    responseStatus: number | null;
  }): Promise<void> {
    await db.insert(webhookDeliveries).values({
      endpointId: entry.endpointId,
      event: entry.event,
      payload: entry.payload,
      status: entry.status,
      responseStatus: entry.responseStatus ?? null,
    });
  }
}
