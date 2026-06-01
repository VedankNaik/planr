/**
 * Test helper utilities for Planr E2E tests.
 *
 * Each test should create its own isolated user + workspace via the API
 * to avoid state pollution between tests.
 *
 * Better Auth exposes /api/auth/sign-up/email and /api/auth/sign-in/email
 * as HTTP endpoints for programmatic auth (no browser interaction needed).
 */

import { request } from "@playwright/test";

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:3000";

export interface TestUser {
  name: string;
  email: string;
  password: string;
}

export interface TestWorkspace {
  name: string;
  slug: string;
}

export interface CreatedTestContext {
  user: TestUser;
  workspaceSlug: string;
  projectId: string;
  /** Raw cookies from the API login — pass to browser context storageState */
  cookies: Array<{
    name: string;
    value: string;
    domain: string;
    path: string;
    expires: number;
    httpOnly: boolean;
    secure: boolean;
    sameSite: "Strict" | "Lax" | "None";
  }>;
}

/** Generate a unique test user. Timestamp + random suffix prevent collisions in parallel runs. */
export function generateTestUser(prefix = "test"): TestUser {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    name: `Test User ${suffix}`,
    email: `${prefix}-${suffix}@planr-test.invalid`,
    password: "TestPass123!",
  };
}

/** Generate a unique workspace slug */
export function generateWorkspaceSlug(prefix = "ws"): string {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return `${prefix}-${suffix}`;
}

/**
 * Register a new user via the Better Auth API.
 * Returns the session cookies set by the API.
 */
export async function registerUserViaApi(user: TestUser): Promise<{
  cookies: CreatedTestContext["cookies"];
}> {
  const ctx = await request.newContext({ baseURL: API_BASE });

  const res = await ctx.post("/api/auth/sign-up/email", {
    data: {
      name: user.name,
      email: user.email,
      password: user.password,
    },
  });

  if (!res.ok()) {
    const body = await res.text();
    throw new Error(
      `Failed to register user ${user.email}: ${res.status()} ${body}`,
    );
  }

  const state = await ctx.storageState();
  await ctx.dispose();

  return {
    cookies: state.cookies as CreatedTestContext["cookies"],
  };
}

/**
 * Sign in an existing user via the Better Auth API.
 * Returns the session cookies.
 */
export async function signInUserViaApi(user: TestUser): Promise<{
  cookies: CreatedTestContext["cookies"];
}> {
  const ctx = await request.newContext({ baseURL: API_BASE });

  const res = await ctx.post("/api/auth/sign-in/email", {
    data: {
      email: user.email,
      password: user.password,
    },
  });

  if (!res.ok()) {
    const body = await res.text();
    throw new Error(
      `Failed to sign in user ${user.email}: ${res.status()} ${body}`,
    );
  }

  const state = await ctx.storageState();
  await ctx.dispose();

  return {
    cookies: state.cookies as CreatedTestContext["cookies"],
  };
}

/**
 * Create a workspace via the Planr REST API (requires auth cookies).
 */
export async function createWorkspaceViaApi(
  cookies: CreatedTestContext["cookies"],
  workspace: { name: string; slug: string },
): Promise<{ id: string; slug: string; name: string }> {
  const ctx = await request.newContext({
    baseURL: API_BASE,
    storageState: {
      cookies,
      origins: [],
    },
  });

  const res = await ctx.post("/api/workspaces", {
    data: {
      name: workspace.name,
      slug: workspace.slug,
    },
  });

  if (!res.ok()) {
    const body = await res.text();
    throw new Error(
      `Failed to create workspace ${workspace.slug}: ${res.status()} ${body}`,
    );
  }

  const data = await res.json();
  await ctx.dispose();
  return data;
}

/**
 * Create a project via the Planr REST API.
 */
export async function createProjectViaApi(
  cookies: CreatedTestContext["cookies"],
  workspaceSlug: string,
  project: { name: string; identifier: string },
): Promise<{ id: string; name: string; identifier: string }> {
  const ctx = await request.newContext({
    baseURL: API_BASE,
    storageState: { cookies, origins: [] },
  });

  const res = await ctx.post(`/api/workspaces/${workspaceSlug}/projects`, {
    data: {
      name: project.name,
      identifier: project.identifier,
    },
  });

  if (!res.ok()) {
    const body = await res.text();
    throw new Error(
      `Failed to create project ${project.name}: ${res.status()} ${body}`,
    );
  }

  const data = await res.json();
  await ctx.dispose();
  return data;
}

/**
 * Create an issue via the Planr REST API.
 */
export async function createIssueViaApi(
  cookies: CreatedTestContext["cookies"],
  workspaceSlug: string,
  projectId: string,
  issue: { title: string; description?: string },
): Promise<{ id: string; title: string }> {
  const ctx = await request.newContext({
    baseURL: API_BASE,
    storageState: { cookies, origins: [] },
  });

  const res = await ctx.post(
    `/api/workspaces/${workspaceSlug}/projects/${projectId}/issues`,
    {
      data: {
        title: issue.title,
        description: issue.description ?? null,
        priority: "none",
      },
    },
  );

  if (!res.ok()) {
    const body = await res.text();
    throw new Error(
      `Failed to create issue ${issue.title}: ${res.status()} ${body}`,
    );
  }

  const data = await res.json();
  await ctx.dispose();
  return data;
}

/**
 * Full setup: register user, create workspace, create project.
 * Returns everything needed to start a test.
 */
export async function setupTestContext(options?: {
  prefix?: string;
}): Promise<CreatedTestContext> {
  const prefix = options?.prefix ?? "e2e";
  const user = generateTestUser(prefix);
  const workspaceSlug = generateWorkspaceSlug(prefix);

  const { cookies } = await registerUserViaApi(user);

  await createWorkspaceViaApi(cookies, {
    name: `${user.name}'s Workspace`,
    slug: workspaceSlug,
  });

  const project = await createProjectViaApi(cookies, workspaceSlug, {
    name: "Test Project",
    identifier: "TP",
  });

  return {
    user,
    workspaceSlug,
    projectId: project.id,
    cookies,
  };
}
