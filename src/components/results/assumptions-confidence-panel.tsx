"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, ShieldAlert } from "lucide-react";
import type { PublicReportProjection } from "@/lib/reports/sanitize";
import type { OptimizationReport } from "@/lib/schemas/report";
import { formatUsd } from "@/lib/utils";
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

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">Pricing {report.pricingVersion}</Badge>
            <Badge variant="accent">Engine {report.calculationVersion}</Badge>
          </div>
          <CardTitle className="mt-2 text-base">
            Assumptions, Data Confidence &amp; Stage Waterfall
          </CardTitle>
          <CardDescription>
            Clear separation between verified provider rates, user-supplied
            inputs, inferred values, and scenario modeling assumptions.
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

      <CardContent className="space-y-4">
        {/* Stage Waterfall Always Visible */}
        <div className="grid gap-2 text-xs sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <span className="text-slate-500">1. Baseline</span>
            <p className="mt-0.5 font-mono font-semibold text-[#0b1526]">
              {formatUsd(report.stageCosts.baselineUsd, 2)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <span className="text-slate-500">2. Downgrade</span>
            <p className="mt-0.5 font-mono font-semibold text-[#0b1526]">
              {formatUsd(report.stageCosts.afterDowngradeUsd, 2)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <span className="text-slate-500">3. Caching</span>
            <p className="mt-0.5 font-mono font-semibold text-[#0b1526]">
              {formatUsd(report.stageCosts.afterCachingUsd, 2)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <span className="text-slate-500">4. Batch API</span>
            <p className="mt-0.5 font-mono font-semibold text-[#0b1526]">
              {formatUsd(report.stageCosts.afterBatchUsd, 2)}
            </p>
          </div>
          <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-2.5">
            <span className="text-teal-800">5. Routing</span>
            <p className="mt-0.5 font-mono font-semibold text-teal-950">
              {formatUsd(report.stageCosts.afterRoutingUsd, 2)}
            </p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5">
            <span className="text-emerald-800">6. Meterline (-20%)</span>
            <p className="mt-0.5 font-mono font-semibold text-emerald-950">
              {formatUsd(report.stageCosts.afterMeterlineUsd, 2)}
            </p>
          </div>
        </div>

        {report.warnings.length > 0 ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">Engine conditions &amp; exclusions</p>
              {report.warnings.map((w) => (
                <p key={w}>• {w}</p>
              ))}
            </div>
          </div>
        ) : null}

        {expanded ? (
          <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1.5">
              <p className="font-semibold text-[#0b1526]">
                1. Verified pricing ({report.pricingSnapshotDate})
              </p>
              <p className="text-slate-600">
                All input, output, cache write/read, and Batch API rates come
                from official provider pages recorded in{" "}
                <span className="font-mono">PRICING_SOURCES.md</span> under
                version <span className="font-mono">{report.pricingVersion}</span>.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1.5">
              <p className="font-semibold text-[#0b1526]">
                2. User-provided information
              </p>
              <p className="text-slate-600">
                {report.provenanceSummary
                  ? `${report.provenanceSummary.explicitCount} workload parameter(s) explicitly provided and confirmed prior to calculation.`
                  : "All workload parameters confirmed by the user before running the calculation engine."}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1.5">
              <p className="font-semibold text-[#0b1526]">
                3. Inferred information
              </p>
              <p className="text-slate-600">
                {report.provenanceSummary &&
                report.provenanceSummary.inferredCount > 0
                  ? `${report.provenanceSummary.inferredCount} field(s) derived via AI intake or task baselines (${report.provenanceSummary.inferredItems.slice(0, 6).join(", ")}).`
                  : "Zero unreviewed inferred defaults remained at calculation time."}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1.5">
              <p className="font-semibold text-[#0b1526]">
                4. Optimization assumptions
              </p>
              <ul className="space-y-1 text-slate-600">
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
