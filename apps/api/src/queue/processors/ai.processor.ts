import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { QUEUE_NAMES, type AiJobPayload } from "../queue.constants";

// ── Stub processor ────────────────────────────────────────────────────────────
//
// Implemented in Task 20 (Claude API integration).
// Processor is registered now so the queue is active and jobs don't pile up.

@Processor(QUEUE_NAMES.AI)
export class AiProcessor extends WorkerHost {
  private readonly logger = new Logger(AiProcessor.name);

  async process(job: Job<AiJobPayload>): Promise<void> {
    this.logger.log(
      { type: job.data.type },
      "AI job received — Claude API integration pending (Task 20)",
    );
    // TODO(Task 20): call Claude API for the requested AI operation
  }
}
