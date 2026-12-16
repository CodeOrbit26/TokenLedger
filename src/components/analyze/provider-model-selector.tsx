"use client";

import * as React from "react";
import { Check, Database, Layers, Timer } from "lucide-react";
import {
  getModelsForProvider,
  getModelWithPricing,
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
import { Badge } from "@/components/ui/badge";

const TIER_LABELS: Record<ModelTierClass, string> = {
  flagship: "Flagship",
  mid_tier: "Mid-tier",
  smallest: "Smallest",
};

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
  const models = getModelsForProvider(selectedProvider);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          1. Choose AI provider
        </p>
        <div
          role="radiogroup"
          aria-label="AI provider"
          className="mt-2.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          {PROVIDER_VALUES.map((provider) => {
            const active = provider === selectedProvider;
            const providerModels = getModelsForProvider(provider);
            const meta = PROVIDER_DESCRIPTIONS[provider];
            return (
              <button
                key={provider}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  const first = providerModels[0]?.modelSlug ?? "";
                  onSelectProvider(provider, first);
                }}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/40",
                  active
                    ? "border-[#0d9488] bg-teal-50/40 shadow-[0_1px_3px_rgba(13,148,136,0.12)]"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60",
                )}
              >
                <ProviderBadgeIcon provider={provider} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0b1526]">
                      {PROVIDER_LABELS[provider]}
                    </span>
                    {active ? (
                      <Check
                        className="h-4 w-4 shrink-0 text-[#0d9488]"
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                  <p className="text-[11px] font-medium text-slate-500">
                    {meta.shortTag} · {providerModels.length} models
                  </p>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                    {meta.summary}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            2. Choose current model ({PROVIDER_LABELS[selectedProvider]})
          </p>
          <span className="font-mono text-[11px] text-slate-500">
            Rates per 1M tokens · verified catalog
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Current model"
          className="mt-2.5 grid gap-3 sm:grid-cols-2"
        >
          {models.map((model) => {
            const active = model.modelSlug === selectedModelSlug;
            const pricing = getModelWithPricing(model.modelSlug)?.pricing;

            return (
              <button
                key={model.modelSlug}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectModel(model.modelSlug)}
                className={cn(
                  "flex flex-col justify-between rounded-xl border p-4 text-left transition-all cursor-pointer",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/40",
                  active
                    ? "border-[#0d9488] bg-teal-50/35 shadow-[0_1px_3px_rgba(13,148,136,0.12)]"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60",
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ProviderBadgeIcon
                        provider={selectedProvider}
                        size="sm"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#0b1526]">
                          {model.displayName}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {model.modelSlug}
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant={
                        model.tierClass === "flagship"
                          ? "navy"
                          : model.tierClass === "mid_tier"
                            ? "accent"
                            : "neutral"
                      }
                    >
                      {TIER_LABELS[model.tierClass]}
                    </Badge>
                  </div>

                  <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
                    {model.notes}
                  </p>
                </div>

                <div className="mt-3.5 space-y-2 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono">
                      <Layers className="h-3 w-3 text-slate-500" aria-hidden="true" />
                      {formatCompactNumber(model.contextWindowTokens)} ctx
                    </span>
                    {model.supportsPromptCaching ? (
                      <span className="inline-flex items-center gap-1 rounded bg-teal-50 px-1.5 py-0.5 text-teal-800">
                        <Database className="h-3 w-3" aria-hidden="true" />
                        Caching
                      </span>
                    ) : null}
                    {model.supportsBatchApi ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800">
                        <Timer className="h-3 w-3" aria-hidden="true" />
                        Batch 50%
                      </span>
                    ) : null}
                    {model.isOpenWeight ? (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                        Open-weight
                      </span>
                    ) : null}
                  </div>

                  {pricing ? (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Input / Output</span>
                      <span className="font-mono font-semibold tabular-nums text-[#0b1526]">
                        ${pricing.inputPer1mUsd.toFixed(2)} / $
                        {pricing.outputPer1mUsd.toFixed(2)} per 1M
                      </span>
                    </div>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
