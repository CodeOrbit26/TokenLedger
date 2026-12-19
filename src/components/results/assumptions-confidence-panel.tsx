"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, ShieldAlert } from "lucide-react";
import { formatCurrencyAmount } from "@/lib/engine/fx";
import type { PublicReportProjection } from "@/lib/reports/sanitize";
import type { OptimizationReport } from "@/lib/schemas/report";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type ReportLike = OptimizationReport | PublicReportProjection;

export function AssumptionsConfidencePanel({
  report,
}: {
  report: ReportLike;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const currency = report.currency ?? "USD";

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 border-b border-[var(--border-subtle)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">Pricing {report.pricingVersion}</Badge>
            <Badge variant="neutral">Engine {report.calculationVersion}</Badge>
          </div>
          <CardTitle className="mt-2 text-base">
            Assumptions, Data Confidence &amp; Stage Waterfall
          </CardTitle>
          <CardDescription>
            Transparent distinction between verified vendor list rates,
            confirmed user inputs, inferred baselines, and modeling rules.
          </CardDescription>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? (
            <>
              Collapse details
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              Expand assumptions
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          )}
        </Button>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        <div className="grid gap-2 text-xs sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5">
            <span className="text-[var(--text-subtle)]">1. Baseline</span>
            <p className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
              {formatCurrencyAmount(report.stageCosts.baselineUsd, currency, 2)}
            </p>
          </div>
          <div className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5">
            <span className="text-[var(--text-subtle)]">2. Model Sizing</span>
            <p className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
              {formatCurrencyAmount(report.stageCosts.afterDowngradeUsd, currency, 2)}
            </p>
          </div>
          <div className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5">
            <span className="text-[var(--text-subtle)]">3. Caching</span>
            <p className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
              {formatCurrencyAmount(report.stageCosts.afterCachingUsd, currency, 2)}
            </p>
          </div>
          <div className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5">
            <span className="text-[var(--text-subtle)]">4. Batch / Async</span>
            <p className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
              {formatCurrencyAmount(
                report.stageCosts.afterWorkloadDistributionUsd ??
                  report.stageCosts.afterBatchUsd,
                currency,
                2,
              )}
            </p>
          </div>
          <div className="rounded-sm border border-[var(--accent-border)] bg-[var(--accent-soft)] p-2.5">
            <span className="text-[var(--accent-text)]">5. Core Optimized</span>
            <p className="mt-0.5 font-mono font-semibold text-[var(--accent-primary)]">
              {formatCurrencyAmount(report.stageCosts.afterRoutingUsd, currency, 2)}
            </p>
          </div>
          <div className="rounded-sm border border-[var(--success-border)] bg-[var(--success-soft)] p-2.5">
            <span className="text-[var(--success-text)]">6. Meterline (-20%)</span>
            <p className="mt-0.5 font-mono font-semibold text-[var(--success-text)]">
              {formatCurrencyAmount(report.stageCosts.afterMeterlineUsd, currency, 2)}
            </p>
          </div>
        </div>

        {report.warnings.length > 0 ? (
          <div className="flex items-start gap-2.5 rounded-md border border-[var(--warning-border)] bg-[var(--warning-soft)] p-3 text-xs text-[var(--warning-text)]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">Engine conditions &amp; exclusions</p>
              {report.warnings.map((w) => (
                <p key={w}>• {w}</p>
              ))}
            </div>
          </div>
        ) : null}

        {expanded ? (
          <div className="grid gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
            <div className="space-y-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                1. Verified pricing ({report.pricingSnapshotDate})
              </p>
              <p className="text-[var(--text-muted)]">
                All token input, output, cache read/write, and Batch API rates
                trace to official vendor pricing recorded in{" "}
                <span className="font-mono">docs/PRICING_DATA_SOURCES.md</span> under
                version{" "}
                <span className="font-mono">{report.pricingVersion}</span>.
              </p>
            </div>

            <div className="space-y-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                2. User-provided information
              </p>
              <p className="text-[var(--text-muted)]">
                {report.provenanceSummary
                  ? `${report.provenanceSummary.explicitCount} workload parameter(s) explicitly provided or imported and confirmed prior to calculation.`
                  : "All workload parameters confirmed by the user before running the calculation engine."}
              </p>
            </div>

            <div className="space-y-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                3. Inferred information
              </p>
              <p className="text-[var(--text-muted)]">
                {report.provenanceSummary &&
                report.provenanceSummary.inferredCount > 0
                  ? `${report.provenanceSummary.inferredCount} field(s) derived via AI intake or task baselines (${report.provenanceSummary.inferredItems.slice(0, 6).join(", ")}).`
                  : "Zero unreviewed inferred defaults remained at calculation time."}
              </p>
            </div>

            <div className="space-y-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                4. Optimization assumptions
              </p>
              <ul className="space-y-1 text-[var(--text-muted)]">
                {report.assumptions.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
