import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { EmailService } from "../../email/email.service";
import { QUEUE_NAMES, type EmailJobPayload } from "../queue.constants";

@Processor(QUEUE_NAMES.EMAIL)
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(private readonly emailService: EmailService) {
    super();
  }

  async process(job: Job<EmailJobPayload>): Promise<void> {
    const { to, template, data } = job.data;

    this.logger.debug(
      { to, template, attempt: job.attemptsMade + 1 },
      "Processing email job",
    );

    await this.emailService.sendTemplate(
      to,
      template as Parameters<EmailService["sendTemplate"]>[1],
      data,
    );
  }
}
