"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type {
  LeverChartDatum,
  SpendComparisonDatum,
} from "./charts-recharts";

export type { LeverChartDatum, SpendComparisonDatum };

function ChartSkeleton({ label }: { label: string }) {
  return (
    <div className="flex h-[260px] w-full items-center justify-center rounded-sm border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] font-mono text-xs text-[var(--text-muted)]">
      {label}
    </div>
  );
}

const DynamicLeverContributionChart = dynamic(
  () =>
    import("./charts-recharts").then((mod) => ({
      default: mod.LeverContributionChartImpl,
    })),
  {
    ssr: false,
    loading: () => <ChartSkeleton label="Loading savings breakdown chart..." />,
  },
);

const DynamicSpendComparisonChart = dynamic(
  () =>
    import("./charts-recharts").then((mod) => ({
      default: mod.SpendComparisonChartImpl,
    })),
  {
    ssr: false,
    loading: () => <ChartSkeleton label="Loading cost comparison chart..." />,
  },
);

function useDeferredChartMount(label: string) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [shouldRender, setShouldRender] = React.useState(false);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || shouldRender) return;

    let mounted = false;
    const activate = () => {
      if (mounted) return;
      mounted = true;
      setShouldRender(true);
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries, obs) => {
              if (entries.some((entry) => entry.isIntersecting)) {
                activate();
                obs.disconnect();
              }
            },
            { rootMargin: "240px 0px" },
          )
        : null;

    observer?.observe(el);
    const timeoutId = window.setTimeout(activate, 250);

    return () => {
      observer?.disconnect();
      window.clearTimeout(timeoutId);
    };
  }, [shouldRender]);

  return { containerRef, shouldRender, fallbackLabel: label };
}

export function LeverContributionChart({
  data,
}: {
  data: LeverChartDatum[];
}) {
  const { containerRef, shouldRender, fallbackLabel } = useDeferredChartMount(
    "Loading savings breakdown chart...",
  );

  return (
    <div ref={containerRef}>
      {shouldRender ? (
        <DynamicLeverContributionChart data={data} />
      ) : (
        <ChartSkeleton label={fallbackLabel} />
      )}
    </div>
  );
}

export function SpendComparisonChart({
  data,
}: {
  data: SpendComparisonDatum[];
}) {
  const { containerRef, shouldRender, fallbackLabel } = useDeferredChartMount(
    "Loading cost comparison chart...",
  );

  return (
    <div ref={containerRef}>
      {shouldRender ? (
        <DynamicSpendComparisonChart data={data} />
      ) : (
        <ChartSkeleton label={fallbackLabel} />
      )}
    </div>
  );
}
