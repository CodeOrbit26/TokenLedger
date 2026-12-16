"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { getModelWithPricing } from "@/lib/catalog/pricing";
import type { LineRecommendation } from "@/lib/schemas/report";
import {
  PROVIDER_LABELS,
  TASK_TYPE_LABELS,
} from "@/lib/schemas/workload-constants";
import { cn, formatUsd } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function ExpandedLineDetails({
  line,
}: {
  line: LineRecommendation;
}) {
  return (
    <div className="space-y-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 text-xs">
          <p className="font-semibold uppercase tracking-wider text-slate-500">
            Optimization explanation &amp; trade-offs
          </p>
          <p className="text-sm font-medium text-[#0b1526]">
            {line.currentModelName} → {line.recommendedModelName} (saves{" "}
            <span className="font-mono text-emerald-700">
              {formatUsd(line.monthlySavingsUsd, 2)}/mo
            </span>
            , {line.savingsPercentage}%)
          </p>
          <p className="text-slate-600 leading-relaxed">
            <strong>Why recommended:</strong> {line.oneSentenceReason}
          </p>
          {line.routingNote ? (
            <p className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-600">
              <strong>Routing assumption:</strong> {line.routingNote}
            </p>
          ) : null}
          {line.warnings.length > 0 ? (
            <div className="space-y-1 rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-2 text-amber-950">
              {line.warnings.map((w) => (
                <p key={w}>• {w}</p>
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-4 text-xs">
          <p className="font-semibold uppercase tracking-wider text-slate-500">
            Sequential stage spend (anti-double-counting)
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="rounded border border-slate-100 bg-slate-50 p-2">
              <span className="text-slate-500">Baseline</span>
              <p className="font-mono font-semibold text-[#0b1526]">
                {formatUsd(line.stageCosts.baselineUsd, 2)}
              </p>
            </div>
            <div className="rounded border border-slate-100 bg-slate-50 p-2">
              <span className="text-slate-500">After Downgrade</span>
              <p className="font-mono font-semibold text-[#0b1526]">
                {formatUsd(line.stageCosts.afterDowngradeUsd, 2)}
              </p>
            </div>
            <div className="rounded border border-slate-100 bg-slate-50 p-2">
              <span className="text-slate-500">After Caching</span>
              <p className="font-mono font-semibold text-[#0b1526]">
                {formatUsd(line.stageCosts.afterCachingUsd, 2)}
              </p>
            </div>
            <div className="rounded border border-slate-100 bg-slate-50 p-2">
              <span className="text-slate-500">After Batch</span>
              <p className="font-mono font-semibold text-[#0b1526]">
                {formatUsd(line.stageCosts.afterBatchUsd, 2)}
              </p>
            </div>
            <div className="rounded border border-teal-200 bg-teal-50/50 p-2">
              <span className="text-teal-800">Core Optimized</span>
              <p className="font-mono font-semibold text-teal-950">
                {formatUsd(line.stageCosts.afterRoutingUsd, 2)}
              </p>
            </div>
            <div className="rounded border border-emerald-200 bg-emerald-50/50 p-2">
              <span className="text-emerald-800">Meterline (-20%)</span>
              <p className="font-mono font-semibold text-emerald-950">
                {formatUsd(line.stageCosts.afterMeterlineUsd, 2)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div>
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Top 3 eligible model options for this workload
        </p>

        {/* Desktop/Tablet Model Comparison Table */}
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Model</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Input / 1M</TableHead>
                <TableHead>Output / 1M</TableHead>
                <TableHead>Est. Cost</TableHead>
                <TableHead>Quality Tier</TableHead>
                <TableHead>Main Trade-off &amp; Explanation</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {line.topThreeOptions.map((option) => {
                const catalogFallback = getModelWithPricing(
                  option.modelSlug,
                )?.pricing;
                const inputRate =
                  option.inputPer1mUsd || catalogFallback?.inputPer1mUsd || 0;
                const outputRate =
                  option.outputPer1mUsd || catalogFallback?.outputPer1mUsd || 0;

                return (
                  <TableRow key={option.modelSlug}>
                    <TableCell className="font-semibold text-[#0b1526] whitespace-nowrap">
                      {option.displayName}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-slate-600">
                      {PROVIDER_LABELS[option.provider]}
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums whitespace-nowrap">
                      ${inputRate.toFixed(2)}
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums whitespace-nowrap">
                      ${outputRate.toFixed(2)}
                    </TableCell>
                    <TableCell className="font-mono font-semibold tabular-nums whitespace-nowrap text-[#0b1526]">
                      {formatUsd(option.projectedMonthlyUsd, 2)}/mo
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          option.qualityTier === "frontier"
                            ? "navy"
                            : option.qualityTier === "strong"
                              ? "accent"
                              : "neutral"
                        }
                      >
                        {option.qualityTier}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600 space-y-1">
                      {option.recommendationExplanation ? (
                        <p className="font-medium text-[#0b1526]">
                          {option.recommendationExplanation}
                        </p>
                      ) : null}
                      <p>{option.tradeoffNote}</p>
                      <a
                        href={option.benchmarkSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#0f766e] hover:underline"
                      >
                        {option.benchmarkSourceName}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {/* Mobile Model Comparison Cards */}
        <div className="space-y-3 md:hidden">
          {line.topThreeOptions.map((option) => {
            const catalogFallback = getModelWithPricing(
              option.modelSlug,
            )?.pricing;
            const inputRate =
              option.inputPer1mUsd || catalogFallback?.inputPer1mUsd || 0;
            const outputRate =
              option.outputPer1mUsd || catalogFallback?.outputPer1mUsd || 0;

            return (
              <div
                key={option.modelSlug}
                className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#0b1526]">
                      {option.displayName}
                    </p>
                    <p className="text-slate-500">
                      {PROVIDER_LABELS[option.provider]}
                    </p>
                  </div>
                  <Badge
                    variant={
                      option.qualityTier === "frontier"
                        ? "navy"
                        : option.qualityTier === "strong"
                          ? "accent"
                          : "neutral"
                    }
                  >
                    {option.qualityTier}
                  </Badge>
                </div>
                <div className="flex items-center justify-between border-y border-slate-100 py-2">
                  <span className="font-mono text-slate-600">
                    ${inputRate.toFixed(2)} in / ${outputRate.toFixed(2)} out
                  </span>
                  <span className="font-mono font-semibold text-[#0b1526]">
                    {formatUsd(option.projectedMonthlyUsd, 2)}/mo
                  </span>
                </div>
                {option.recommendationExplanation ? (
                  <p className="font-medium text-[#0b1526]">
                    {option.recommendationExplanation}
                  </p>
                ) : null}
                <p className="text-slate-600">{option.tradeoffNote}</p>
                <a
                  href={option.benchmarkSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#0f766e] hover:underline"
                >
                  {option.benchmarkSourceName}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function WorkloadBreakdownSection({
  lines,
}: {
  lines: LineRecommendation[];
}) {
  const [expandedIndices, setExpandedIndices] = React.useState<number[]>([0]);

  function toggleIndex(index: number) {
    setExpandedIndices((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index],
    );
  }

  return (
    <section className="space-y-4" aria-labelledby="workload-breakdown-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="workload-breakdown-heading"
            className="text-xl font-semibold tracking-[-0.02em] text-[#0b1526]"
          >
            Workload-by-workload breakdown
          </h2>
          <p className="text-sm text-slate-600">
            Expand any workload row to inspect stage costs, assumptions, and top
            3 eligible models.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            setExpandedIndices((prev) =>
              prev.length === lines.length ? [] : lines.map((_, idx) => idx),
            )
          }
        >
          {expandedIndices.length === lines.length
            ? "Collapse all details"
            : "Expand all details"}
        </Button>
      </div>

      {/* Desktop & Tablet Breakdown Table */}
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Workload</TableHead>
              <TableHead>Current Model</TableHead>
              <TableHead>Current Cost</TableHead>
              <TableHead>Recommended Model</TableHead>
              <TableHead>Optimized Cost</TableHead>
              <TableHead>Savings</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead className="text-right">Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((line, index) => {
              const isExpanded = expandedIndices.includes(index);
              return (
                <React.Fragment key={`${line.lineLabel}-${index}`}>
                  <TableRow
                    className={cn(isExpanded && "bg-slate-50/70")}
                  >
                    <TableCell className="font-semibold text-[#0b1526]">
                      {line.lineLabel}
                      <span className="mt-0.5 block text-xs font-normal text-slate-500">
                        {TASK_TYPE_LABELS[line.taskType]}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-slate-700">
                      {line.currentModelName}
                    </TableCell>
                    <TableCell className="font-mono font-medium tabular-nums whitespace-nowrap">
                      {formatUsd(line.currentMonthlyUsd, 2)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="font-medium text-[#0b1526]">
                        {line.recommendedModelName}
                      </span>
                      <Badge
                        variant="accent"
                        className="ml-1.5 text-[10px] px-1.5 py-0"
                      >
                        {line.recommendedQualityTier}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono font-semibold tabular-nums whitespace-nowrap text-teal-900">
                      {formatUsd(line.postOptimizationMonthlyUsd, 2)}
                    </TableCell>
                    <TableCell className="font-mono font-semibold tabular-nums whitespace-nowrap text-emerald-700">
                      {formatUsd(line.monthlySavingsUsd, 2)}
                      <span className="block text-[11px] font-normal text-slate-500">
                        -{line.savingsPercentage}%
                      </span>
                    </TableCell>
                    <TableCell className="max-w-xs text-xs text-slate-600">
                      {line.oneSentenceReason}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-expanded={isExpanded}
                        onClick={() => toggleIndex(index)}
                      >
                        {isExpanded ? (
                          <>
                            Hide
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </>
                        ) : (
                          <>
                            Inspect
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </>
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                  {isExpanded ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={8} className="bg-white p-4">
                        <ExpandedLineDetails line={line} />
                      </TableCell>
                    </TableRow>
                  ) : null}
                </React.Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Mobile-specific Breakdown Cards */}
      <div className="space-y-4 md:hidden">
        {lines.map((line, index) => {
          const isExpanded = expandedIndices.includes(index);
          return (
            <Card key={`${line.lineLabel}-mobile-${index}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle>{line.lineLabel}</CardTitle>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {TASK_TYPE_LABELS[line.taskType]}
                    </p>
                  </div>
                  <Badge variant="emerald">-{line.savingsPercentage}%</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div>
                    <span className="text-slate-500">Current</span>
                    <p className="font-medium text-[#0b1526]">
                      {line.currentModelName}
                    </p>
                    <p className="font-mono font-semibold">
                      {formatUsd(line.currentMonthlyUsd, 2)}/mo
                    </p>
                  </div>
                  <div>
                    <span className="text-teal-800">Recommended</span>
                    <p className="font-medium text-[#0b1526]">
                      {line.recommendedModelName}
                    </p>
                    <p className="font-mono font-semibold text-emerald-700">
                      {formatUsd(line.postOptimizationMonthlyUsd, 2)}/mo
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {line.oneSentenceReason}
                </p>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  aria-expanded={isExpanded}
                  onClick={() => toggleIndex(index)}
                >
                  {isExpanded ? (
                    <>
                      Hide top 3 options &amp; assumptions
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      Inspect top 3 options &amp; assumptions
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </>
                  )}
                </Button>

                {isExpanded ? <ExpandedLineDetails line={line} /> : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
