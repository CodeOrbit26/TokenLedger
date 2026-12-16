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
    <div className="flex h-[260px] w-full items-center justify-center rounded-lg border border-slate-100 bg-slate-50/70 text-xs text-slate-600">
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

function useMountNearViewport(label: string) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [shouldRender, setShouldRender] = React.useState(false);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || shouldRender) return;

    if (typeof IntersectionObserver === "undefined") {
      const frameId = requestAnimationFrame(() => setShouldRender(true));
      return () => cancelAnimationFrame(frameId);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldRender]);

  return { containerRef, shouldRender, fallbackLabel: label };
}

export function LeverContributionChart({
  data,
}: {
  data: LeverChartDatum[];
}) {
  const { containerRef, shouldRender, fallbackLabel } = useMountNearViewport(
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
  const { containerRef, shouldRender, fallbackLabel } = useMountNearViewport(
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
