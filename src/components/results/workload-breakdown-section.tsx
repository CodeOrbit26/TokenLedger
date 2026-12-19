"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { getModelWithPricing } from "@/lib/catalog/pricing";
import { formatCurrencyAmount } from "@/lib/engine/fx";
import type { LineRecommendation } from "@/lib/schemas/report";
import type { WorkloadLineInput } from "@/lib/schemas/workload";
import {
  PROVIDER_LABELS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPE_LABELS,
  type SupportedCurrency,
  type TaskType,
} from "@/lib/schemas/workload-constants";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  inputLine,
  currency,
}: {
  line: LineRecommendation;
  inputLine?: WorkloadLineInput;
  currency: SupportedCurrency;
}) {
  return (
    <div className="space-y-5 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4 sm:p-5">
      {inputLine ? (
        <div className="grid grid-cols-2 gap-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-xs sm:grid-cols-5">
          <div>
            <span className="text-[var(--text-subtle)]">Monthly Volume</span>
            <p className="font-mono font-semibold text-[var(--text-primary)]">
              {inputLine.monthlyRequests.toLocaleString("en-US")} req
            </p>
          </div>
          <div>
            <span className="text-[var(--text-subtle)]">Avg Tokens / Req</span>
            <p className="font-mono font-semibold text-[var(--text-primary)]">
              {inputLine.avgInputTokens} in / {inputLine.avgOutputTokens} out
            </p>
          </div>
          <div>
            <span className="text-[var(--text-subtle)]">Quality Bar</span>
            <p className="font-medium text-[var(--text-primary)]">
              {QUALITY_REQUIREMENT_LABELS[inputLine.qualityRequirement]}
            </p>
          </div>
          <div>
            <span className="text-[var(--text-subtle)]">Repeated Prefix</span>
            <p className="font-mono font-semibold text-[var(--text-primary)]">
              {Math.round(inputLine.repeatedPrefixShare * 100)}%
            </p>
          </div>
          <div>
            <span className="text-[var(--text-subtle)]">24h Batchable</span>
            <p className="font-mono font-semibold text-[var(--text-primary)]">
              {Math.round(inputLine.batchEligibleShare * 100)}%
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 text-xs">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Recommendation rationale &amp; trade-offs
          </p>
          <p className="text-sm font-medium text-[var(--text-primary)]">
            {line.currentModelName} → {line.recommendedModelName} (est. savings{" "}
            <span className="font-mono text-[var(--success-text)]">
              {formatCurrencyAmount(line.monthlySavingsUsd, currency, 2)}/mo
            </span>
            , {line.savingsPercentage}%)
          </p>
          <p className="leading-relaxed text-[var(--text-secondary)]">
            <strong>Reasoning:</strong> {line.oneSentenceReason}
          </p>
          <p className="font-mono text-[11px] text-[var(--text-muted)]">
            Sizing {formatCurrencyAmount(line.levers.modelDowngradeUsd, currency, 2)} ·
            Caching {formatCurrencyAmount(line.levers.promptCachingUsd, currency, 2)} ·
            Batch {formatCurrencyAmount(line.levers.batchPricingUsd, currency, 2)} ·
            Routing {formatCurrencyAmount(line.levers.routingUsd, currency, 2)}
          </p>
          {line.recommendedModelSlug !== line.currentModelSlug ? (
            <p className="rounded-sm border border-[var(--warning-border)] bg-[var(--warning-soft)] px-2.5 py-1.5 text-[var(--warning-text)]">
              <strong>Benchmark validation required:</strong> Quality-tier match does not guarantee equivalent outputs on your prompts. Run an offline eval sample before switching production traffic.
            </p>
          ) : null}
          {line.routingNote ? (
            <p className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[var(--text-muted)]">
              <strong>Routing assumption:</strong> {line.routingNote}
            </p>
          ) : null}
          {(() => {
            const extraWarnings =
              line.recommendedModelSlug !== line.currentModelSlug
                ? line.warnings.filter(
                    (w) => !w.includes("does not guarantee equivalent output quality"),
                  )
                : line.warnings;
            return extraWarnings.length > 0 ? (
              <div className="space-y-1 rounded-sm border border-[var(--warning-border)] bg-[var(--warning-soft)] px-2.5 py-2 text-[var(--warning-text)]">
                {extraWarnings.map((w) => (
                  <p key={w}>• {w}</p>
                ))}
              </div>
            ) : null;
          })()}
        </div>

        <div className="space-y-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 text-xs">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Sequential stage ledger (anti-double-counting)
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
              <span className="text-[var(--text-subtle)]">Baseline</span>
              <p className="font-mono font-semibold text-[var(--text-primary)]">
                {formatCurrencyAmount(line.stageCosts.baselineUsd, currency, 2)}
              </p>
            </div>
            <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
              <span className="text-[var(--text-subtle)]">After Sizing</span>
              <p className="font-mono font-semibold text-[var(--text-primary)]">
                {formatCurrencyAmount(line.stageCosts.afterDowngradeUsd, currency, 2)}
              </p>
            </div>
            <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
              <span className="text-[var(--text-subtle)]">After Caching</span>
              <p className="font-mono font-semibold text-[var(--text-primary)]">
                {formatCurrencyAmount(line.stageCosts.afterCachingUsd, currency, 2)}
              </p>
            </div>
            <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
              <span className="text-[var(--text-subtle)]">After Batch</span>
              <p className="font-mono font-semibold text-[var(--text-primary)]">
                {formatCurrencyAmount(line.stageCosts.afterBatchUsd, currency, 2)}
              </p>
            </div>
            <div className="rounded-sm border border-[var(--accent-border)] bg-[var(--accent-soft)] p-2">
              <span className="text-[var(--accent-text)]">Core Optimized</span>
              <p className="font-mono font-semibold text-[var(--accent-primary)]">
                {formatCurrencyAmount(line.stageCosts.afterRoutingUsd, currency, 2)}
              </p>
            </div>
            <div className="rounded-sm border border-[var(--success-border)] bg-[var(--success-soft)] p-2">
              <span className="text-[var(--success-text)]">Meterline (-20%)</span>
              <p className="font-mono font-semibold text-[var(--success-text)]">
                {formatCurrencyAmount(line.stageCosts.afterMeterlineUsd, currency, 2)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Audit Trace Inspector */}
      {line.auditTrace ? (
        <details className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 text-xs">
          <summary className="cursor-pointer font-mono text-[11px] font-medium text-[var(--accent-primary)]">
            Inspect mathematical audit trace ({line.auditTrace.pricingSnapshotId} · {line.auditTrace.region})
          </summary>
          <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <p className="font-mono text-[11px] text-[var(--text-muted)]">
              Current rates: ${line.auditTrace.pricingSnapshotUsed.currentInputPer1mUsd.toFixed(3)} / ${line.auditTrace.pricingSnapshotUsed.currentOutputPer1mUsd.toFixed(3)} per 1M · Target rates: ${line.auditTrace.pricingSnapshotUsed.recommendedInputPer1mUsd.toFixed(3)} / ${line.auditTrace.pricingSnapshotUsed.recommendedOutputPer1mUsd.toFixed(3)} per 1M
            </p>
            <ul className="space-y-1 font-mono text-[11px] text-[var(--text-secondary)]">
              {line.auditTrace.formulas.map((f) => (
                <li key={f}>• {f}</li>
              ))}
            </ul>
          </div>
        </details>
      ) : null}

      <div>
        <p className="mb-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--text-muted)]">
          Top 3 eligible model options for this workload
        </p>

        {/* Desktop & Tablet Model Comparison Table */}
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
                <TableHead>Main Trade-off &amp; Benchmark Citation</TableHead>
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
                    <TableCell className="whitespace-nowrap font-semibold text-[var(--text-primary)]">
                      {option.displayName}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-[var(--text-muted)]">
                      {PROVIDER_LABELS[option.provider]}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums">
                      ${inputRate.toFixed(2)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums">
                      ${outputRate.toFixed(2)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatCurrencyAmount(option.projectedMonthlyUsd, currency, 2)}/mo
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          option.qualityTier === "frontier"
                            ? "navy"
                            : option.qualityTier === "strong"
                              ? "accent"
                              : option.qualityTier === "unverified"
                                ? "warning"
                                : "neutral"
                        }
                      >
                        {option.qualityTier}
                      </Badge>
                    </TableCell>
                    <TableCell className="space-y-1 text-xs text-[var(--text-muted)]">
                      {option.recommendationExplanation ? (
                        <p className="font-medium text-[var(--text-primary)]">
                          {option.recommendationExplanation}
                        </p>
                      ) : null}
                      <p>{option.tradeoffNote}</p>
                      <a
                        href={option.benchmarkSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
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

        {/* Mobile Model Comparison List */}
        <div className="divide-y divide-[var(--border-default)] rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] md:hidden">
          {line.topThreeOptions.map((option) => {
            const catalogFallback = getModelWithPricing(
              option.modelSlug,
            )?.pricing;
            const inputRate =
              option.inputPer1mUsd || catalogFallback?.inputPer1mUsd || 0;
            const outputRate =
              option.outputPer1mUsd || catalogFallback?.outputPer1mUsd || 0;

            return (
              <div key={option.modelSlug} className="space-y-2 p-3.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {option.displayName}
                    </p>
                    <p className="text-[var(--text-subtle)]">
                      {PROVIDER_LABELS[option.provider]}
                    </p>
                  </div>
                  <Badge
                    variant={
                      option.qualityTier === "frontier"
                        ? "navy"
                        : option.qualityTier === "strong"
                          ? "accent"
                          : option.qualityTier === "unverified"
                            ? "warning"
                            : "neutral"
                    }
                  >
                    {option.qualityTier}
                  </Badge>
                </div>
                <div className="flex items-center justify-between border-y border-[var(--border-subtle)] py-2 font-mono">
                  <span className="text-[var(--text-muted)]">
                    ${inputRate.toFixed(2)} in / ${outputRate.toFixed(2)} out
                  </span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {formatCurrencyAmount(option.projectedMonthlyUsd, currency, 2)}/mo
                  </span>
                </div>
                {option.recommendationExplanation ? (
                  <p className="font-medium text-[var(--text-primary)]">
                    {option.recommendationExplanation}
                  </p>
                ) : null}
                <p className="text-[var(--text-muted)]">{option.tradeoffNote}</p>
                <a
                  href={option.benchmarkSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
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
  inputLines,
  currency = "USD",
}: {
  lines: LineRecommendation[];
  inputLines?: WorkloadLineInput[];
  currency?: SupportedCurrency;
}) {
  const [expandedIndices, setExpandedIndices] = React.useState<number[]>([0]);
  const [taskFilter, setTaskFilter] = React.useState<"all" | TaskType>("all");

  const distinctTasks = React.useMemo(
    () => Array.from(new Set(lines.map((l) => l.taskType))),
    [lines],
  );

  const visibleEntries = React.useMemo(
    () =>
      lines
        .map((line, index) => ({ line, index }))
        .filter(({ line }) => taskFilter === "all" || line.taskType === taskFilter),
    [lines, taskFilter],
  );

  function toggleIndex(index: number) {
    setExpandedIndices((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index],
    );
  }

  return (
    <section className="space-y-4" aria-labelledby="workload-breakdown-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="workload-breakdown-heading"
            className="text-lg font-semibold tracking-[-0.02em] text-[var(--text-primary)]"
          >
            Workload-by-Workload Breakdown
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Expand any endpoint to inspect stage cascades, audit formulas, and the
            top 3 eligible model alternatives.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {distinctTasks.length > 1 ? (
            <div
              role="group"
              aria-label="Filter workloads by task category"
              className="inline-flex flex-wrap gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-muted)] p-1"
            >
              <button
                type="button"
                aria-pressed={taskFilter === "all"}
                onClick={() => setTaskFilter("all")}
                className={cn(
                  "cursor-pointer rounded-xs px-2.5 py-1 text-xs font-medium transition-colors",
                  taskFilter === "all"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                )}
              >
                All ({lines.length})
              </button>
              {distinctTasks.map((task) => (
                <button
                  key={task}
                  type="button"
                  aria-pressed={taskFilter === task}
                  onClick={() => setTaskFilter(task)}
                  className={cn(
                    "cursor-pointer rounded-xs px-2.5 py-1 text-xs font-medium transition-colors",
                    taskFilter === task
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                  )}
                >
                  {TASK_TYPE_LABELS[task]}
                </button>
              ))}
            </div>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const visibleIndices = visibleEntries.map((entry) => entry.index);
              const allVisibleExpanded =
                visibleIndices.length > 0 &&
                visibleIndices.every((idx) => expandedIndices.includes(idx));
              setExpandedIndices(allVisibleExpanded ? [] : visibleIndices);
            }}
          >
            {visibleEntries.length > 0 &&
            visibleEntries.every((entry) =>
              expandedIndices.includes(entry.index),
            )
              ? "Collapse all details"
              : "Expand all details"}
          </Button>
        </div>
      </div>

      {/* Desktop & Tablet Breakdown Table */}
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Workload</TableHead>
              <TableHead>Current</TableHead>
              <TableHead>Baseline</TableHead>
              <TableHead>Recommended</TableHead>
              <TableHead>Optimized</TableHead>
              <TableHead>Est. Savings</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead className="text-right">Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleEntries.map(({ line, index }) => {
              const isExpanded = expandedIndices.includes(index);
              return (
                <React.Fragment key={`${line.lineLabel}-${index}`}>
                  <TableRow
                    className={cn(isExpanded && "bg-[var(--bg-surface-muted)]/60")}
                  >
                    <TableCell className="font-semibold text-[var(--text-primary)]">
                      {line.lineLabel}
                      <span className="mt-0.5 block font-mono text-[11px] font-normal text-[var(--text-subtle)]">
                        {TASK_TYPE_LABELS[line.taskType]}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-[var(--text-muted)]">
                      {line.currentModelName}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono font-medium tabular-nums">
                      {formatCurrencyAmount(line.currentMonthlyUsd, currency, 2)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="font-medium text-[var(--text-primary)]">
                        {line.recommendedModelName}
                      </span>
                      <Badge
                        variant={
                          line.recommendedQualityTier === "unverified"
                            ? "warning"
                            : "accent"
                        }
                        className="ml-1.5 px-1.5 py-0 text-[10px]"
                      >
                        {line.recommendedQualityTier}
                      </Badge>
                      {line.recommendedModelSlug !== line.currentModelSlug ? (
                        <span className="mt-0.5 block font-mono text-[10px] text-[var(--warning-text)]">
                          Eval validation required
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono font-semibold tabular-nums text-[var(--accent-primary)]">
                      {formatCurrencyAmount(
                        line.postOptimizationMonthlyUsd,
                        currency,
                        2,
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono font-semibold tabular-nums text-[var(--success-text)]">
                      {formatCurrencyAmount(line.monthlySavingsUsd, currency, 2)}
                      <span className="block text-[11px] font-normal text-[var(--text-subtle)]">
                        -{line.savingsPercentage}%
                      </span>
                    </TableCell>
                    <TableCell className="max-w-xs text-xs text-[var(--text-muted)]">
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
                            <ChevronDown
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </>
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                  {isExpanded ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={8} className="bg-[var(--bg-surface)] p-4">
                        <ExpandedLineDetails
                          line={line}
                          inputLine={inputLines?.[index]}
                          currency={currency}
                        />
                      </TableCell>
                    </TableRow>
                  ) : null}
                </React.Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Breakdown Ledger Cards */}
      <div className="space-y-3 md:hidden">
        {visibleEntries.map(({ line, index }) => {
          const isExpanded = expandedIndices.includes(index);
          return (
            <div
              key={`${line.lineLabel}-mobile-${index}`}
              className="space-y-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {line.lineLabel}
                  </p>
                  <p className="font-mono text-[11px] text-[var(--text-subtle)]">
                    {TASK_TYPE_LABELS[line.taskType]}
                  </p>
                </div>
                <Badge variant="emerald">-{line.savingsPercentage}%</Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-sm border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 text-xs">
                <div>
                  <span className="text-[var(--text-subtle)]">Current</span>
                  <p className="font-medium text-[var(--text-primary)]">
                    {line.currentModelName}
                  </p>
                  <p className="font-mono font-semibold text-[var(--text-primary)]">
                    {formatCurrencyAmount(line.currentMonthlyUsd, currency, 2)}/mo
                  </p>
                </div>
                <div>
                  <span className="text-[var(--accent-text)]">Recommended</span>
                  <p className="font-medium text-[var(--text-primary)]">
                    {line.recommendedModelName}
                  </p>
                  <p className="font-mono font-semibold text-[var(--accent-primary)]">
                    {formatCurrencyAmount(
                      line.postOptimizationMonthlyUsd,
                      currency,
                      2,
                    )}
                    /mo
                  </p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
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

              {isExpanded ? (
                <ExpandedLineDetails
                  line={line}
                  inputLine={inputLines?.[index]}
                  currency={currency}
                />
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
