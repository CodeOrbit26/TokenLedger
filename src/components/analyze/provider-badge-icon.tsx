import * as React from "react";
import type { ProviderId } from "@/lib/schemas/workload-constants";
import { cn } from "@/lib/utils";

const PROVIDER_CODES: Record<ProviderId, string> = {
  openai: "OA",
  anthropic: "AN",
  google: "GG",
  aws_bedrock: "AB",
  mistral: "MS",
  deepseek: "DS",
  groq: "GQ",
  together_ai: "TA",
  fireworks_ai: "FW",
};

export function ProviderBadgeIcon({
  provider,
  size = "md",
  className,
}: {
  provider: ProviderId;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] font-mono font-medium tracking-tight text-[var(--text-secondary)]",
        size === "sm" ? "h-5.5 w-5.5 text-[9.5px]" : "h-7 w-7 text-[10px]",
        className,
      )}
    >
      {PROVIDER_CODES[provider]}
    </span>
  );
}
