import { Injectable } from "@nestjs/common";
import {
  activities,
  type DbClient,
  type TransactionClient,
  type NewActivity,
} from "@planr/db";
import type { ActivityVerbValue } from "@planr/types";

export type ActivityEntry = Omit<NewActivity, "id" | "createdAt" | "verb"> & {
  verb: ActivityVerbValue;
};

@Injectable()
export class ActivityService {
  async record(
    tx: DbClient | TransactionClient,
    entry: ActivityEntry,
  ): Promise<void> {
    await tx.insert(activities).values(entry);
  }
}
