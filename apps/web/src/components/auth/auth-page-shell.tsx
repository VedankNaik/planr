interface AuthPageShellProps {
  children: React.ReactNode;
}

export function AuthPageShell({ children }: AuthPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-4 bg-background">
      <div className="flex items-center gap-2">
        <span className="text-2xl font-semibold tracking-tight">planr</span>
      </div>
      <div className="w-full max-w-sm">{children}</div>
      <p className="text-center text-xs text-muted-foreground">
        By continuing, you agree to our{" "}
        <a
          href="/terms"
          className="underline underline-offset-4 hover:text-foreground transition-colors"
        >
          Terms
        </a>
        {" · "}
        <a
          href="/privacy"
          className="underline underline-offset-4 hover:text-foreground transition-colors"
        >
          Privacy
        </a>
      </p>
    </div>
  );
}
