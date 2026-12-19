"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Edit3 } from "lucide-react";
import {
  getModelWithPricing,
  PRICING_SNAPSHOT_DATE,
  PRICING_VERSION,
} from "@/lib/catalog";
import {
  CURRENCY_LABELS,
  CURRENCY_VALUES,
  PROVIDER_LABELS,
  QUALITY_REQUIREMENT_LABELS,
  RANKING_OBJECTIVE_LABELS,
  RANKING_OBJECTIVE_VALUES,
  REGION_LABELS,
  TASK_TYPE_LABELS,
  type RankingObjective,
  type SupportedCurrency,
} from "@/lib/schemas/workload";
import {
  validateDraftLine,
  type DraftWorkloadLine,
} from "@/components/analyze/workload-line-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function ReviewAssumptionsPanel({
  lines,
  currency,
  rankingObjective,
  onCurrencyChange,
  onObjectiveChange,
  confirmed,
  onConfirmedChange,
  onEditWorkloads,
  onEditLineModel,
  onEditLineDetails,
  confirmError,
}: {
  lines: DraftWorkloadLine[];
  currency: SupportedCurrency;
  rankingObjective: RankingObjective;
  onCurrencyChange: (currency: SupportedCurrency) => void;
  onObjectiveChange: (objective: RankingObjective) => void;
  confirmed: boolean;
  onConfirmedChange: (checked: boolean) => void;
  onEditWorkloads: () => void;
  onEditLineModel?: (lineIndex: number) => void;
  onEditLineDetails?: (lineIndex: number) => void;
  confirmError?: string | null;
}) {
  const validations = lines.map((line) => validateDraftLine(line));
  const invalidCount = validations.filter((v) => !v.valid).length;

  return (
    <div className="space-y-6 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
            Review inputs &amp; modeling preferences
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            Inspect every assumption before calculation. Missing optional percentages default to 0% so zero speculative savings are assumed.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onEditWorkloads}>
          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
          Edit workloads
        </Button>
      </div>

      {invalidCount > 0 ? (
        <Alert variant="warning" title="Missing or invalid values remain">
          {invalidCount} workload{" "}
          {invalidCount === 1 ? "line still requires" : "lines still require"} valid
          volume or token numbers before calculation.
        </Alert>
      ) : null}

      {/* Concise Transparent Per-Line Review */}
      <div className="divide-y divide-[var(--border-subtle)] rounded-sm border border-[var(--border-default)] bg-[var(--bg-canvas)]">
        {lines.map((line, index) => {
          const validation = validations[index]!;
          const catalogEntry = getModelWithPricing(line.modelSlug);
          const modelDisplay =
            catalogEntry?.model.displayName ?? line.modelSlug;
          const pricingRates =
            catalogEntry?.pricing.inputPer1mUsd !== null &&
            catalogEntry?.pricing.outputPer1mUsd !== null &&
            catalogEntry?.pricing
              ? `$${catalogEntry.pricing.inputPer1mUsd.toFixed(2)}/$${catalogEntry.pricing.outputPer1mUsd.toFixed(2)} per 1M`
              : "Pricing unavailable";
          const hasInferredOrEstimated = Object.values(line.fieldProvenance).some(
            (s) => s === "inferred" || s === "estimated",
          );

          return (
            <div key={line.id} className="space-y-2.5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {validation.valid ? (
                    <CheckCircle2
                      className="h-4 w-4 text-[var(--positive)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="h-4 w-4 text-[var(--warning)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {line.label.trim() || `Workload #${index + 1}`}
                  </span>
                  {hasInferredOrEstimated ? (
                    <span className="font-mono text-[11px] text-[var(--accent-text)]">
                      Contains inferred values
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-xs text-[var(--text-muted)]">
                    {PROVIDER_LABELS[line.provider]} · {modelDisplay} ({pricingRates})
                  </span>
                  {onEditLineModel ? (
                    <button
                      type="button"
                      onClick={() => onEditLineModel(index)}
                      className="cursor-pointer font-mono text-[11px] text-[var(--accent-text)] hover:underline"
                    >
                      Edit model
                    </button>
                  ) : null}
                  {onEditLineDetails ? (
                    <button
                      type="button"
                      onClick={() => onEditLineDetails(index)}
                      className="cursor-pointer font-mono text-[11px] text-[var(--accent-text)] hover:underline"
                    >
                      Edit values
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-2 text-xs text-[var(--text-muted)] sm:grid-cols-3 lg:grid-cols-5">
                <div>
                  Volume:{" "}
                  <span className="font-mono text-[var(--text-primary)]">
                    {line.monthlyRequests !== null
                      ? `${line.monthlyRequests.toLocaleString("en-US")}/mo`
                      : "Missing"}
                  </span>
                </div>
                <div>
                  Tokens:{" "}
                  <span className="font-mono text-[var(--text-primary)]">
                    {line.avgInputTokens ?? "?"} in / {line.avgOutputTokens ?? "?"} out
                  </span>
                </div>
                <div>
                  Prefix caching:{" "}
                  <span className="font-mono text-[var(--text-primary)]">
                    {line.repeatedPrefixShare === null
                      ? "0% (none assumed)"
                      : `${Math.round(line.repeatedPrefixShare * 100)}%`}
                  </span>
                </div>
                <div>
                  24h batchable:{" "}
                  <span className="font-mono text-[var(--text-primary)]">
                    {line.batchEligibleShare === null
                      ? "0% (none assumed)"
                      : `${Math.round(line.batchEligibleShare * 100)}%`}
                  </span>
                </div>
                <div>
                  Bar:{" "}
                  <span className="text-[var(--text-primary)]">
                    {TASK_TYPE_LABELS[line.taskType]} ·{" "}
                    {QUALITY_REQUIREMENT_LABELS[line.qualityRequirement]}
                    {line.region && line.region !== "global"
                      ? ` · ${REGION_LABELS[line.region]}`
                      : ""}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pricing Snapshot Provenance Notice */}
      <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
        Pricing source: Catalog{" "}
        <span className="font-mono text-[var(--text-secondary)]">
          {PRICING_VERSION}
        </span>{" "}
        (verified <span className="font-mono">{PRICING_SNAPSHOT_DATE}</span>).
        Calculations execute sequentially: Baseline → Quality-Gated Sizing → Prefix Caching → Async Batching → Routing → Optional Meterline (-20% scenario).
      </div>

      {/* Analysis Display & Ranking Settings */}
      <div className="grid gap-4 border-t border-[var(--border-subtle)] pt-5 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Display currency
          </label>
          <Select value={currency} onValueChange={onCurrencyChange}>
            <SelectTrigger aria-label="Display currency">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CURRENCY_VALUES.map((c) => (
                <SelectItem key={c} value={c}>
                  {CURRENCY_LABELS[c]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Recommendation ranking objective
          </label>
          <Select value={rankingObjective} onValueChange={onObjectiveChange}>
            <SelectTrigger aria-label="Recommendation ranking objective">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RANKING_OBJECTIVE_VALUES.map((obj) => (
                <SelectItem key={obj} value={obj}>
                  {RANKING_OBJECTIVE_LABELS[obj]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
        <label className="flex cursor-pointer items-start gap-3 rounded-sm border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 text-sm text-[var(--text-primary)]">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={invalidCount > 0}
            onChange={(e) => onConfirmedChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded-xs accent-[var(--accent-primary)]"
          />
          <span>
            <strong>I confirm these workload values</strong> accurately reflect our
            estimated traffic, token counts, and quality tolerances.
          </span>
        </label>
        {confirmError ? (
          <p className="text-xs text-[var(--danger)]">{confirmError}</p>
        ) : null}
      </div>
    </div>
  );
}
