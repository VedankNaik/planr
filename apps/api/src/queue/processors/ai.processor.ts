import { Processor, WorkerHost } from "@nestjs/bullmq";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { Job } from "bullmq";
import { QUEUE_NAMES, type AiJobPayload } from "../queue.constants";
import { AiService } from "../../ai/ai.service";

@Processor(QUEUE_NAMES.AI)
export class AiProcessor extends WorkerHost {
  constructor(
    @InjectPinoLogger(AiProcessor.name)
    private readonly logger: PinoLogger,
    private readonly aiService: AiService,
  ) {
    super();
  }

  async process(job: Job<AiJobPayload>): Promise<unknown> {
    this.logger.info(
      { type: job.data.type, jobId: job.id },
      "Processing AI job",
    );

    switch (job.data.type) {
      case "suggest-priority": {
        const { title, description } = job.data.data as {
          title: string;
          description?: string;
        };
        return this.aiService.suggestPriority(title, description);
      }

      case "breakdown-issue": {
        const { issueId } = job.data.data as { issueId: string };
        return this.aiService.breakdownIssue(issueId);
      }

      case "generate-description": {
        const { prompt, projectId } = job.data.data as {
          prompt: string;
          projectId: string;
        };
        return this.aiService.generateIssue(prompt, projectId);
      }

      case "project-summary": {
        // Reserved for future use — summarize at the project level.
        // Falls through to the default warn path until implemented.
        this.logger.warn(
          { type: job.data.type },
          "AI job type not yet implemented",
        );
        return null;
      }

      default: {
        this.logger.warn(
          { type: (job.data as AiJobPayload).type },
          "Unknown AI job type",
        );
        return null;
      }
    }
  }
}
