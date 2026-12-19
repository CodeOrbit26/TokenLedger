import * as React from "react";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "@/components/ui/motion";

export function MetricDisplay({
  label,
  value,
  animatedNumber,
  caption,
  tone = "default",
  className,
}: {
  label: string;
  value: string;
  animatedNumber?: { value: number; format: (n: number) => string };
  caption?: string;
  tone?: "default" | "accent" | "positive" | "dark";
  className?: string;
}) {
  return (
    <div className={cn("p-4 sm:p-5", className)}>
      <p className="text-[12px] font-medium text-[var(--text-muted)]">
        {label}
      </p>
      <p
        className={cn(
          "mt-1 font-mono text-[1.45rem] font-semibold tabular-nums tracking-[-0.025em]",
          tone === "positive"
            ? "text-[var(--positive)]"
            : "text-[var(--text-primary)]",
        )}
      >
        {animatedNumber ? (
          <AnimatedNumber
            value={animatedNumber.value}
            format={animatedNumber.format}
          />
        ) : (
          value
        )}
      </p>
      {caption ? (
        <p className="mt-0.5 text-[12px] text-[var(--text-subtle)]">{caption}</p>
      ) : null}
    </div>
  );
}
