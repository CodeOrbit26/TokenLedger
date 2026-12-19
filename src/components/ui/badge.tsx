import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[10.5px] font-medium tracking-[0.01em]",
  {
    variants: {
      variant: {
        neutral:
          "border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]",
        accent:
          "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]",
        emerald:
          "border-[var(--positive-border)] bg-[var(--positive-soft)] text-[var(--positive)]",
        navy: "border-[var(--bg-inverted)] bg-[var(--bg-inverted)] text-[var(--text-inverted)] dark:border-[var(--border-strong)]",
        warning:
          "border-[var(--warning-border)] bg-[var(--warning-soft)] text-[var(--warning)]",
        danger:
          "border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, className }))} {...props} />
  );
}
