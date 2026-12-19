import * as React from "react";
import { AlertTriangle, FileSearch, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        "flex flex-col items-center justify-center p-8 text-center",
        className,
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-sm border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]">
        <FileSearch className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
        {title}
      </h2>
      <p className="mt-1 max-w-md text-sm text-[var(--text-muted)]">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </Card>
  );
}

export function ErrorState({
  title = "Unable to load data",
  description,
  action,
  className,
}: {
  title?: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center border-[var(--danger-border)] bg-[var(--danger-soft)] p-8 text-center",
        className,
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-sm border border-[var(--danger-border)] bg-[var(--bg-surface)] text-[var(--danger)]">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
        {title}
      </h2>
      <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </Card>
  );
}

export function LoadingState({
  label = "Calculating optimization model...",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <Card
      aria-busy="true"
      className={cn(
        "flex flex-col items-center justify-center gap-3 p-10 text-center",
        className,
      )}
    >
      <Loader2
        className="h-6 w-6 animate-spin text-[var(--accent-primary)]"
        aria-hidden="true"
      />
      <p className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
        {label}
      </p>
    </Card>
  );
}
