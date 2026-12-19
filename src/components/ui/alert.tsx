import * as React from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "flex items-start gap-3 rounded-sm border p-4 text-sm leading-relaxed",
  {
    variants: {
      variant: {
        info: "border-[var(--info-border)] bg-[var(--info-soft)] text-[var(--text-secondary)]",
        success:
          "border-[var(--positive-border)] bg-[var(--positive-soft)] text-[var(--text-primary)]",
        warning:
          "border-[var(--warning-border)] bg-[var(--warning-soft)] text-[var(--text-primary)]",
        error:
          "border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--text-primary)]",
      },
    },
    defaultVariants: {
      variant: "info",
    },
  },
);

const ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: TriangleAlert,
  error: AlertCircle,
};

const ICON_COLORS = {
  info: "text-[var(--info)]",
  success: "text-[var(--positive)]",
  warning: "text-[var(--warning)]",
  error: "text-[var(--danger)]",
};

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  title?: string;
}

export function Alert({
  className,
  variant = "info",
  title,
  children,
  ...props
}: AlertProps) {
  const safeVariant = variant ?? "info";
  const Icon = ICONS[safeVariant];
  return (
    <div
      role="status"
      className={cn(alertVariants({ variant: safeVariant, className }))}
      {...props}
    >
      <Icon
        className={cn("mt-0.5 h-4 w-4 shrink-0", ICON_COLORS[safeVariant])}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1 space-y-1">
        {title ? (
          <p className="font-semibold text-[var(--text-primary)]">{title}</p>
        ) : null}
        <div className="text-[var(--text-secondary)]">{children}</div>
      </div>
    </div>
  );
}
