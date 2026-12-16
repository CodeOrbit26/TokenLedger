import * as React from "react";
import { Cpu, Flame, Globe, Layers, Sparkles, Zap } from "lucide-react";
import type { ProviderId } from "@/lib/schemas/workload-constants";
import { cn } from "@/lib/utils";

const PROVIDER_STYLE: Record<
  ProviderId,
  { bg: string; fg: string; ring: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  openai: {
    bg: "bg-slate-900",
    fg: "text-white",
    ring: "ring-slate-900/10",
    Icon: Sparkles,
  },
  anthropic: {
    bg: "bg-amber-950",
    fg: "text-amber-100",
    ring: "ring-amber-900/15",
    Icon: Layers,
  },
  google: {
    bg: "bg-sky-900",
    fg: "text-sky-100",
    ring: "ring-sky-900/15",
    Icon: Globe,
  },
  mistral: {
    bg: "bg-orange-700",
    fg: "text-white",
    ring: "ring-orange-700/15",
    Icon: Flame,
  },
  deepseek: {
    bg: "bg-teal-800",
    fg: "text-teal-50",
    ring: "ring-teal-800/15",
    Icon: Cpu,
  },
  groq: {
    bg: "bg-emerald-800",
    fg: "text-emerald-50",
    ring: "ring-emerald-800/15",
    Icon: Zap,
  },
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
  const { bg, fg, ring, Icon } = PROVIDER_STYLE[provider];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg ring-1",
        bg,
        fg,
        ring,
        size === "sm" ? "h-6 w-6" : "h-8 w-8",
        className,
      )}
    >
      <Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
    </span>
  );
}
