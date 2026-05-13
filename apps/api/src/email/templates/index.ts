// ── Email Templates ────────────────────────────────────────────────────────────
//
// Simple HTML template functions — no JSX build step required.
// Each function returns a { subject, html } pair ready for Resend.

export const EMAIL_TEMPLATES = {
  MENTION: "mention",
  WORKSPACE_INVITE: "workspace_invite",
  ISSUE_ASSIGNED: "issue_assigned",
  EMAIL_VERIFICATION: "email_verification",
  PASSWORD_RESET: "password_reset",
} as const;

export type EmailTemplateName =
  (typeof EMAIL_TEMPLATES)[keyof typeof EMAIL_TEMPLATES];

// ── Shared layout ─────────────────────────────────────────────────────────────

function layout(content: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    body { margin: 0; padding: 0; background: #f5f5f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    .wrapper { max-width: 560px; margin: 40px auto; background: #ffffff; border-radius: 8px; overflow: hidden; border: 1px solid #e5e7eb; }
    .header { background: #18181b; padding: 24px 32px; }
    .header h1 { margin: 0; color: #ffffff; font-size: 20px; font-weight: 600; letter-spacing: -0.3px; }
    .header span { color: #a1a1aa; }
    .body { padding: 32px; }
    .body p { margin: 0 0 16px; color: #374151; font-size: 15px; line-height: 1.6; }
    .body p:last-child { margin-bottom: 0; }
    .cta { display: inline-block; margin: 24px 0 0; padding: 12px 24px; background: #18181b; color: #ffffff !important; border-radius: 6px; font-size: 14px; font-weight: 500; text-decoration: none; }
    .cta:hover { background: #27272a; }
    .footer { padding: 20px 32px; border-top: 1px solid #f3f4f6; }
    .footer p { margin: 0; color: #9ca3af; font-size: 12px; line-height: 1.5; }
    .meta { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px; padding: 12px 16px; margin: 16px 0; }
    .meta p { margin: 0; color: #6b7280; font-size: 13px; }
    strong { color: #111827; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header"><h1>Planr<span>.</span></h1></div>
    <div class="body">${content}</div>
    <div class="footer"><p>You're receiving this email because you have an account on Planr. If you didn't expect this, you can safely ignore it.</p></div>
  </div>
</body>
</html>`;
}

// ── mention ────────────────────────────────────────────────────────────────────

export type MentionData = {
  actorName: string;
  issueSequenceId: string;
  issueTitle: string;
  issueUrl: string;
  commentPreview: string;
};

export function mentionTemplate(data: MentionData): {
  subject: string;
  html: string;
} {
  const preview =
    data.commentPreview.length > 200
      ? data.commentPreview.slice(0, 197) + "..."
      : data.commentPreview;

  return {
    subject: `${data.actorName} mentioned you in ${data.issueSequenceId}`,
    html: layout(`
      <p><strong>${data.actorName}</strong> mentioned you in a comment on <strong>${data.issueSequenceId}: ${data.issueTitle}</strong>.</p>
      <div class="meta"><p>${preview}</p></div>
      <a class="cta" href="${data.issueUrl}">View comment</a>
    `),
  };
}

// ── workspace_invite ──────────────────────────────────────────────────────────

export type WorkspaceInviteData = {
  inviterName: string;
  workspaceName: string;
  inviteUrl: string;
};

export function workspaceInviteTemplate(data: WorkspaceInviteData): {
  subject: string;
  html: string;
} {
  return {
    subject: `${data.inviterName} invited you to ${data.workspaceName} on Planr`,
    html: layout(`
      <p><strong>${data.inviterName}</strong> has invited you to join the <strong>${data.workspaceName}</strong> workspace on Planr.</p>
      <p>Accept the invitation to start collaborating on projects and issues.</p>
      <a class="cta" href="${data.inviteUrl}">Accept invitation</a>
    `),
  };
}

// ── issue_assigned ────────────────────────────────────────────────────────────

export type IssueAssignedData = {
  actorName: string;
  workspaceName: string;
  issueSequenceId: string;
  issueTitle: string;
  issueUrl: string;
};

export function issueAssignedTemplate(data: IssueAssignedData): {
  subject: string;
  html: string;
} {
  return {
    subject: `${data.actorName} assigned ${data.issueSequenceId} to you`,
    html: layout(`
      <p><strong>${data.actorName}</strong> assigned an issue to you in <strong>${data.workspaceName}</strong>.</p>
      <div class="meta"><p><strong>${data.issueSequenceId}:</strong> ${data.issueTitle}</p></div>
      <a class="cta" href="${data.issueUrl}">View issue</a>
    `),
  };
}

// ── email_verification ────────────────────────────────────────────────────────

export type EmailVerificationData = {
  verificationUrl: string;
};

export function emailVerificationTemplate(data: EmailVerificationData): {
  subject: string;
  html: string;
} {
  return {
    subject: "Verify your Planr email address",
    html: layout(`
      <p>Thanks for signing up for Planr. Please verify your email address to complete your account setup.</p>
      <p>This link expires in 24 hours.</p>
      <a class="cta" href="${data.verificationUrl}">Verify email</a>
      <p style="margin-top: 24px; font-size: 13px; color: #6b7280;">Or copy this link: ${data.verificationUrl}</p>
    `),
  };
}

// ── password_reset ────────────────────────────────────────────────────────────

export type PasswordResetData = {
  resetUrl: string;
};

export function passwordResetTemplate(data: PasswordResetData): {
  subject: string;
  html: string;
} {
  return {
    subject: "Reset your Planr password",
    html: layout(`
      <p>We received a request to reset your Planr password. Click the button below to choose a new password.</p>
      <p>This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email.</p>
      <a class="cta" href="${data.resetUrl}">Reset password</a>
      <p style="margin-top: 24px; font-size: 13px; color: #6b7280;">Or copy this link: ${data.resetUrl}</p>
    `),
  };
}

// ── Renderer ──────────────────────────────────────────────────────────────────

export function renderTemplate(
  template: string,
  data: Record<string, unknown>,
): { subject: string; html: string } | null {
  switch (template) {
    case EMAIL_TEMPLATES.MENTION:
      return mentionTemplate(data as MentionData);
    case EMAIL_TEMPLATES.WORKSPACE_INVITE:
      return workspaceInviteTemplate(data as WorkspaceInviteData);
    case EMAIL_TEMPLATES.ISSUE_ASSIGNED:
      return issueAssignedTemplate(data as IssueAssignedData);
    case EMAIL_TEMPLATES.EMAIL_VERIFICATION:
      return emailVerificationTemplate(data as EmailVerificationData);
    case EMAIL_TEMPLATES.PASSWORD_RESET:
      return passwordResetTemplate(data as PasswordResetData);
    default:
      return null;
  }
}
