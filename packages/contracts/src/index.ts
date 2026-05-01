import { initContract } from "@ts-rest/core";
import { activitiesContract } from "./activities.contract";
import { aiContract } from "./ai.contract";
import { authContract } from "./auth.contract";
import { commentsContract } from "./comments.contract";
import { cyclesContract } from "./cycles.contract";
import { filesContract } from "./files.contract";
import { issuesContract } from "./issues.contract";
import { modulesContract } from "./modules.contract";
import { notificationsContract } from "./notifications.contract";
import { projectsContract } from "./projects.contract";
import { savedViewsContract } from "./saved-views.contract";
import { webhooksContract } from "./webhooks.contract";
import { workspacesContract } from "./workspaces.contract";

export * from "./activities.contract";
export * from "./ai.contract";
export * from "./auth.contract";
export * from "./comments.contract";
export * from "./cycles.contract";
export * from "./files.contract";
export * from "./issues.contract";
export * from "./modules.contract";
export * from "./notifications.contract";
export * from "./projects.contract";
export * from "./saved-views.contract";
export * from "./webhooks.contract";
export * from "./workspaces.contract";

const c = initContract();

export const appContract = c.router({
  auth: authContract,
  workspaces: workspacesContract,
  projects: projectsContract,
  issues: issuesContract,
  cycles: cyclesContract,
  modules: modulesContract,
  comments: commentsContract,
  activities: activitiesContract,
  notifications: notificationsContract,
  savedViews: savedViewsContract,
  webhooks: webhooksContract,
  ai: aiContract,
  files: filesContract,
});

export type AppContract = typeof appContract;
