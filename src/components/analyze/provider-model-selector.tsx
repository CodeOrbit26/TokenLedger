"use client";

import * as React from "react";
import { Check, Search } from "lucide-react";
import {
  getModelsForProvider,
  getModelWithPricing,
  PRICING_SNAPSHOT_DATE,
  PRICING_VERSION,
} from "@/lib/catalog";
import {
  PROVIDER_DESCRIPTIONS,
  PROVIDER_LABELS,
  PROVIDER_VALUES,
  type ModelTierClass,
  type ProviderId,
} from "@/lib/schemas/workload-constants";
import { cn, formatCompactNumber } from "@/lib/utils";
import { ProviderBadgeIcon } from "@/components/analyze/provider-badge-icon";
import { Input } from "@/components/ui/input";

const TIER_LABELS: Record<ModelTierClass, string> = {
  flagship: "Flagship",
  mid_tier: "Mid-tier",
  smallest: "Compact",
};

type ModelCapabilityFilter =
  | "all"
  | "flagship"
  | "mid_tier"
  | "smallest"
  | "caching"
  | "batch";

export function ProviderModelSelector({
  selectedProvider,
  selectedModelSlug,
  onSelectProvider,
  onSelectModel,
}: {
  selectedProvider: ProviderId;
  selectedModelSlug: string;
  onSelectProvider: (provider: ProviderId, defaultModelSlug: string) => void;
  onSelectModel: (modelSlug: string) => void;
}) {
  const [modelFilter, setModelFilter] =
    React.useState<ModelCapabilityFilter>("all");
  const [searchQuery, setSearchQuery] = React.useState("");

  const providerModels = React.useMemo(
    () => getModelsForProvider(selectedProvider),
    [selectedProvider],
  );

  const filteredModels = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return providerModels.filter((model) => {
      if (modelFilter === "flagship" && model.tierClass !== "flagship") {
        return false;
      }
      if (modelFilter === "mid_tier" && model.tierClass !== "mid_tier") {
        return false;
      }
      if (modelFilter === "smallest" && model.tierClass !== "smallest") {
        return false;
      }
      if (modelFilter === "caching" && !model.supportsPromptCaching) {
        return false;
      }
      if (modelFilter === "batch" && !model.supportsBatchApi) {
        return false;
      }
      if (q) {
        const hay = `${model.displayName} ${model.modelSlug} ${model.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [providerModels, modelFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Provider
          </p>
          <span className="font-mono text-[11px] text-[var(--text-subtle)]">
            Catalog {PRICING_VERSION} · Verified {PRICING_SNAPSHOT_DATE}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="AI provider"
          className="grid gap-2 sm:grid-cols-3"
        >
          {PROVIDER_VALUES.map((provider) => {
            const active = provider === selectedProvider;
            const availableForProvider = getModelsForProvider(provider).filter(
              (m) => {
                const entry = getModelWithPricing(m.modelSlug);
                return (
                  m.availability === "available" &&
                  entry?.pricing.availability === "available" &&
                  entry.pricing.inputPer1mUsd !== null &&
                  entry.pricing.outputPer1mUsd !== null
                );
              },
            );
            const meta = PROVIDER_DESCRIPTIONS[provider];
            return (
              <button
                key={provider}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={availableForProvider.length === 0}
                onClick={() => {
                  const first = availableForProvider[0]?.modelSlug ?? "";
                  setModelFilter("all");
                  setSearchQuery("");
                  onSelectProvider(provider, first);
                }}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-sm border p-3 text-left transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/45",
                  active
                    ? "border-[var(--accent-text)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-default)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-subtle)]",
                  availableForProvider.length === 0 &&
                    "cursor-not-allowed opacity-50",
                )}
              >
                <ProviderBadgeIcon provider={provider} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {PROVIDER_LABELS[provider]}
                    </span>
                    {active ? (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                  <p className="truncate font-mono text-[11px] text-[var(--text-subtle)]">
                    {meta.shortTag}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Current model ({PROVIDER_LABELS[selectedProvider]})
          </p>
          <span className="font-mono text-[11px] text-[var(--text-subtle)]">
            USD Input / Output per 1M tokens
          </span>
        </div>

        {/* Model search & capability filters */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter models..."
              aria-label="Filter models by name or capability"
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div
            role="group"
            aria-label="Filter models by tier or capability"
            className="flex flex-wrap gap-1"
          >
            {(
              [
                ["all", "All"],
                ["flagship", "Flagship"],
                ["mid_tier", "Mid-tier"],
                ["smallest", "Compact"],
                ["caching", "Cache"],
                ["batch", "Batch 50%"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={modelFilter === key}
                onClick={() => setModelFilter(key)}
                className={cn(
                  "cursor-pointer rounded-xs border px-2 py-1 font-mono text-[11px] transition-colors",
                  modelFilter === key
                    ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div
          role="radiogroup"
          aria-label="Current model"
          className="divide-y divide-[var(--border-subtle)] rounded-sm border border-[var(--border-default)] bg-[var(--bg-canvas)]"
        >
          {filteredModels.length === 0 ? (
            <div className="p-4 text-xs text-[var(--text-muted)]">
              No models match the current filter for {PROVIDER_LABELS[selectedProvider]}.{" "}
              <button
                type="button"
                onClick={() => {
                  setModelFilter("all");
                  setSearchQuery("");
                }}
                className="cursor-pointer font-medium text-[var(--accent-text)] hover:underline"
              >
                Clear filters
              </button>
            </div>
          ) : (
            filteredModels.map((model) => {
              const pricing = getModelWithPricing(model.modelSlug)?.pricing;
              const isAvailable =
                model.availability === "available" &&
                pricing?.availability === "available" &&
                pricing.inputPer1mUsd !== null &&
                pricing.outputPer1mUsd !== null;
              const active = model.modelSlug === selectedModelSlug;

              return (
                <button
                  key={model.modelSlug}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={!isAvailable}
                  onClick={() => isAvailable && onSelectModel(model.modelSlug)}
                  className={cn(
                    "flex w-full cursor-pointer flex-col gap-2 p-3.5 text-left transition-colors sm:flex-row sm:items-center sm:justify-between",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-primary)]/45",
                    active
                      ? "bg-[var(--accent-soft)]"
                      : "hover:bg-[var(--bg-surface-subtle)]",
                    !isAvailable && "cursor-not-allowed opacity-50",
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {model.displayName}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--text-subtle)]">
                        {TIER_LABELS[model.tierClass]} ·{" "}
                        {formatCompactNumber(model.contextWindowTokens)} ctx
                      </span>
                      {model.supportsToolCalling ? (
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          Tools
                        </span>
                      ) : null}
                      {model.supportsPromptCaching ? (
                        <span className="font-mono text-[11px] text-[var(--accent-text)]">
                          Cache
                        </span>
                      ) : null}
                      {model.supportsBatchApi ? (
                        <span className="font-mono text-[11px] text-[var(--positive)]">
                          Batch 50%
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-[var(--text-muted)] line-clamp-1">
                      {model.notes}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-mono text-xs font-medium tabular-nums text-[var(--text-primary)]">
                      {isAvailable &&
                      pricing?.inputPer1mUsd !== null &&
                      pricing?.outputPer1mUsd !== null
                        ? `$${pricing.inputPer1mUsd.toFixed(2)} / $${pricing.outputPer1mUsd.toFixed(2)}`
                        : "Pricing unavailable"}
                    </span>
                    <span
                      className={cn(
                        "flex h-4 w-4 items-center justify-center rounded-full border",
                        active
                          ? "border-[var(--accent-text)] bg-[var(--accent-primary)] text-white"
                          : "border-[var(--border-strong)]",
                      )}
                    >
                      {active ? (
                        <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      ) : null}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
