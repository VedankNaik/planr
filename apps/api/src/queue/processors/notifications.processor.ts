import { Processor, WorkerHost, InjectQueue } from "@nestjs/bullmq";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { Job, Queue } from "bullmq";
import { db, notifications, users, issues } from "@planr/db";
import { eq, inArray } from "drizzle-orm";
import {
  QUEUE_NAMES,
  type NotificationsJobPayload,
  type EmailJobPayload,
} from "../queue.constants";
import { EMAIL_TEMPLATES } from "../../email/templates/index";

// ── Processor ─────────────────────────────────────────────────────────────────
//
// Fan-out: creates one notification row per mentioned user, then queues
// an email job for each user who has a verified email address.

@Processor(QUEUE_NAMES.NOTIFICATIONS)
export class NotificationsProcessor extends WorkerHost {
  constructor(
    @InjectPinoLogger(NotificationsProcessor.name)
    private readonly logger: PinoLogger,
    @InjectQueue(QUEUE_NAMES.EMAIL)
    private readonly emailQueue: Queue<EmailJobPayload>,
  ) {
    super();
  }

  async process(job: Job<NotificationsJobPayload>): Promise<void> {
    const { workspaceId, mentionedUserIds, actorId, issueId, commentId } =
      job.data;

    if (mentionedUserIds.length === 0) return;

    // Insert notification rows
    await db.insert(notifications).values(
      mentionedUserIds.map((recipientId) => ({
        workspaceId,
        recipientId,
        actorId,
        type: "issue_mentioned" as const,
        issueId,
      })),
    );

    this.logger.debug(
      { count: mentionedUserIds.length, issueId },
      "Mention notifications created",
    );

    // Look up data needed for email templates
    const [mentionedUsers, actor, issue] = await Promise.all([
      db
        .select({ id: users.id, email: users.email, name: users.name })
        .from(users)
        .where(inArray(users.id, mentionedUserIds)),
      db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, actorId))
        .limit(1),
      db
        .select({ sequenceId: issues.sequenceId, title: issues.title })
        .from(issues)
        .where(eq(issues.id, issueId))
        .limit(1),
    ]);

    const actorName = actor[0]?.name ?? "Someone";
    const issueData = issue[0];
    if (!issueData) return; // issue deleted — skip emails

    // Queue one email job per mentioned user
    const emailJobs = mentionedUsers.map((user) => ({
      name: "mention-email",
      data: {
        to: user.email,
        subject: `${actorName} mentioned you in ${issueData.sequenceId}`,
        template: EMAIL_TEMPLATES.MENTION,
        data: {
          actorName,
          issueSequenceId: issueData.sequenceId,
          issueTitle: issueData.title,
          // Placeholder URL — replaced with actual frontend URL in production
          issueUrl: `/issues/${issueId}`,
          commentPreview: commentId,
        },
      } satisfies EmailJobPayload,
    }));

    if (emailJobs.length > 0) {
      await this.emailQueue.addBulk(emailJobs);
      this.logger.debug(
        { count: emailJobs.length, issueId },
        "Mention email jobs queued",
      );
    }
  }
}
