// ─── Shared formatting helpers ────────────────────────────────────────────────

/**
 * Format a date string as a short locale date, e.g. "Jan 5".
 */
export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

/**
 * Format a date string as relative human time, e.g. "5m ago", "2h ago", "3d ago".
 */
export function formatRelativeTime(dateStr: string): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

/**
 * Format a byte count as a human-readable file size, e.g. "1.2 MB".
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Convert a display name to a URL-safe slug, e.g. "My Workspace" → "my-workspace".
 */
export function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/**
 * Derive a short project identifier from a name, e.g. "Website Redesign" → "WR".
 */
export function toIdentifier(name: string): string {
  const words = name.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  if (!words.length) return "";
  const initials = words.map((w) => w[0].toUpperCase()).join("");
  return (initials.length >= 2 ? initials : words[0].toUpperCase()).slice(0, 5);
}
