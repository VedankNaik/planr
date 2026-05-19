import { Processor, WorkerHost } from "@nestjs/bullmq";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { Job } from "bullmq";
import { EmailService } from "../../email/email.service";
import { QUEUE_NAMES, type EmailJobPayload } from "../queue.constants";

@Processor(QUEUE_NAMES.EMAIL)
export class EmailProcessor extends WorkerHost {
  constructor(
    @InjectPinoLogger(EmailProcessor.name)
    private readonly logger: PinoLogger,
    private readonly emailService: EmailService,
  ) {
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
