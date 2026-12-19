"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { OptimizationReport } from "@/lib/schemas/report";
import { formatUsd } from "@/lib/utils";
import {
  LeverContributionChart,
  SpendComparisonChart,
  type LeverChartDatum,
  type SpendComparisonDatum,
} from "@/components/ui/charts";
import {
  AnimatedNumber,
  Reveal,
  SpotlightSurface,
} from "@/components/ui/motion";

export function IllustrativeSavingsSection({
  sampleReport,
}: {
  sampleReport: OptimizationReport;
}) {
  const spendData: SpendComparisonDatum[] = [
    {
      stage: "Current Baseline",
      monthlyUsd: sampleReport.currentMonthlyUsd,
      fill: "var(--chart-1)",
    },
    {
      stage: "Core Optimized",
      monthlyUsd: sampleReport.optimizedMonthlyUsd,
      fill: "var(--chart-2)",
    },
    {
      stage: "Committed (-20%)",
      monthlyUsd: sampleReport.meterlineMonthlyUsd,
      fill: "var(--chart-4)",
    },
  ];

  const leverData: LeverChartDatum[] = [
    {
      name: "Model sizing",
      savingsUsd: sampleReport.leverBreakdown.modelDowngradeUsd,
      fill: "var(--chart-1)",
    },
    {
      name: "Prompt caching",
      savingsUsd: sampleReport.leverBreakdown.promptCachingUsd,
      fill: "var(--chart-2)",
    },
    {
      name: "Batch API (24h)",
      savingsUsd: sampleReport.leverBreakdown.batchPricingUsd,
      fill: "var(--chart-3)",
    },
    {
      name: "Model routing",
      savingsUsd: sampleReport.leverBreakdown.routingUsd,
      fill: "var(--chart-4)",
    },
  ];

  return (
    <section
      id="sample-analysis"
      aria-labelledby="sample-analysis-heading"
      className="scroll-mt-16 border-b border-[var(--border-default)] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <Reveal>
          <div className="flex flex-col gap-3 pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--accent-text)]">
                Illustrative Sample Calculation
              </p>
              <h2
                id="sample-analysis-heading"
                className="mt-1.5 font-sans text-xl font-semibold tracking-[-0.02em] text-[var(--text-primary)] sm:text-2xl"
              >
                Output from the deterministic engine on a 240K-call SaaS reference
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                Computed from catalog{" "}
                <span className="font-mono text-[var(--text-secondary)]">
                  {sampleReport.pricingVersion}
                </span>{" "}
                for 40,000 monthly GPT-4o support chats and 200,000 nightly ticket classifications. Modeled example only—not customer telemetry.
              </p>
            </div>
            <Link
              href={`/results/${sampleReport.publicId}`}
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-[var(--accent-text)] hover:underline"
            >
              Inspect full sample report
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>

        {/* Summary Strip */}
        <Reveal delayMs={60}>
          <div className="grid grid-cols-2 divide-y divide-[var(--border-default)] border-y border-[var(--border-default)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="py-4 sm:pr-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                Baseline Spend
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-[var(--text-primary)] sm:text-2xl">
                <AnimatedNumber
                  value={sampleReport.currentMonthlyUsd}
                  format={(n) => formatUsd(n)}
                />
              </p>
            </div>
            <div className="py-4 pl-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                Core Optimized
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-[var(--accent-text)] sm:text-2xl">
                <AnimatedNumber
                  value={sampleReport.optimizedMonthlyUsd}
                  format={(n) => formatUsd(n)}
                />
              </p>
            </div>
            <div className="py-4 sm:px-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                Annual Core Savings
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-[var(--positive)] sm:text-2xl">
                <AnimatedNumber
                  value={sampleReport.annualSavingsUsd}
                  format={(n) => `${formatUsd(n)}/yr`}
                />
              </p>
            </div>
            <div className="py-4 pl-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                Committed Tier (-20%)
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-[var(--text-primary)] sm:text-2xl">
                <AnimatedNumber
                  value={sampleReport.meterlineMonthlyUsd}
                  format={(n) => `${formatUsd(n)}/mo`}
                />
              </p>
            </div>
          </div>
        </Reveal>

        {/* Compact Side-by-Side Visualizations */}
        <Reveal delayMs={120}>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SpotlightSurface className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-[var(--text-primary)] sm:text-base">
                  Monthly Spend by Stage
                </h3>
                <span className="font-mono text-[11px] text-[var(--text-subtle)]">
                  Illustrative
                </span>
              </div>
              <SpendComparisonChart data={spendData} />
            </SpotlightSurface>

            <SpotlightSurface className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-[var(--text-primary)] sm:text-base">
                  Incremental Dollar Contribution
                </h3>
                <span className="font-mono text-[11px] text-[var(--positive)]">
                  -{sampleReport.savingsPercentage}% conserved
                </span>
              </div>
              <LeverContributionChart data={leverData} />
            </SpotlightSurface>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
