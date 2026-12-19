import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", hasError = false, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        className={cn(
          "flex h-9 w-full rounded-sm border bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/30 focus-visible:border-[var(--accent-primary)]",
          "disabled:cursor-not-allowed disabled:bg-[var(--bg-surface-subtle)] disabled:text-[var(--text-subtle)]",
          hasError
            ? "border-[var(--danger)] focus-visible:ring-[var(--danger)]/25 focus-visible:border-[var(--danger)]"
            : "border-[var(--border-strong)] hover:border-[var(--text-subtle)]",
          className,
        )}
        {...props}
      />
    );
  },
);

Input.displayName = "Input";
