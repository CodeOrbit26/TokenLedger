"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink, RotateCcw } from "lucide-react";
import { PROVIDER_LABELS, type ProviderId } from "@/lib/schemas/workload-constants";
import { formatCompactNumber } from "@/lib/utils";
import { AnimatedNumber, Reveal, SpotlightSurface } from "@/components/ui/motion";

export interface CalculatorModelOption {
  readonly modelSlug: string;
  readonly displayName: string;
  readonly providerId: ProviderId;
  readonly providerLabel: string;
  readonly inputPer1mUsd: number;
  readonly outputPer1mUsd: number;
  readonly cachedInputPer1mUsd: number | null;
  readonly batchInputPer1mUsd: number | null;
  readonly batchOutputPer1mUsd: number | null;
  readonly contextWindowTokens: number;
  readonly supportsBatchApi: boolean;
  readonly supportsPromptCaching: boolean;
  readonly chatTier: string;
  readonly sourceUrl: string;
}

function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "$0.00";
  if (value < 1) return `$${value.toFixed(4)}`;
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatRate(value: number | null): string {
  if (value === null) return "—";
  return value < 0.1 ? `$${value.toFixed(3)}` : `$${value.toFixed(2)}`;
}

const DEFAULT_REQUESTS = "10000";
const DEFAULT_INPUT = "1000";
const DEFAULT_OUTPUT = "500";

export function QuickRateCalculator({
  models,
  snapshotDate,
}: {
  models: readonly CalculatorModelOption[];
  snapshotDate: string;
}) {
  const defaultSlug =
    models.find((m) => m.modelSlug === "gpt-4o")?.modelSlug ??
    models[0]?.modelSlug ??
    "";

  const [selectedSlug, setSelectedSlug] = React.useState(defaultSlug);
  const [requestsRaw, setRequestsRaw] = React.useState(DEFAULT_REQUESTS);
  const [inputTokensRaw, setInputTokensRaw] = React.useState(DEFAULT_INPUT);
  const [outputTokensRaw, setOutputTokensRaw] = React.useState(DEFAULT_OUTPUT);

  const activeModel = React.useMemo(
    () => models.find((m) => m.modelSlug === selectedSlug) ?? models[0] ?? null,
    [models, selectedSlug],
  );

  const groupedModels = React.useMemo(() => {
    const map = new Map<ProviderId, CalculatorModelOption[]>();
    for (const m of models) {
      const list = map.get(m.providerId) ?? [];
      list.push(m);
      map.set(m.providerId, list);
    }
    return Array.from(map.entries());
  }, [models]);

  const requests = Number(requestsRaw);
  const inputTokens = Number(inputTokensRaw);
  const outputTokens = Number(outputTokensRaw);

  const valid =
    Boolean(activeModel) &&
    requestsRaw.trim() !== "" &&
    inputTokensRaw.trim() !== "" &&
    outputTokensRaw.trim() !== "" &&
    Number.isFinite(requests) &&
    Number.isFinite(inputTokens) &&
    Number.isFinite(outputTokens) &&
    requests >= 1 &&
    inputTokens >= 1 &&
    outputTokens >= 0;

  const inputCost =
    valid && activeModel
      ? ((requests * inputTokens) / 1_000_000) * activeModel.inputPer1mUsd
      : null;
  const outputCost =
    valid && activeModel
      ? ((requests * outputTokens) / 1_000_000) * activeModel.outputPer1mUsd
      : null;
  const totalCost =
    inputCost !== null && outputCost !== null ? inputCost + outputCost : null;
  const batchCost =
    valid &&
    activeModel &&
    activeModel.batchInputPer1mUsd !== null &&
    activeModel.batchOutputPer1mUsd !== null
      ? ((requests * inputTokens) / 1_000_000) * activeModel.batchInputPer1mUsd +
        ((requests * outputTokens) / 1_000_000) * activeModel.batchOutputPer1mUsd
      : null;

  const inputSharePct =
    totalCost !== null && totalCost > 0 && inputCost !== null
      ? Math.round((inputCost / totalCost) * 100)
      : 50;
  const batchRatioPct =
    totalCost !== null && totalCost > 0 && batchCost !== null
      ? Math.max(4, Math.min(100, Math.round((batchCost / totalCost) * 100)))
      : 100;

  const lowerCostAlternatives = React.useMemo(() => {
    if (!valid || !activeModel || totalCost === null) return [];
    return models
      .filter(
        (candidate) =>
          candidate.modelSlug !== activeModel.modelSlug &&
          candidate.chatTier !== "unverified" &&
          candidate.chatTier !== "restricted",
      )
      .map((candidate) => {
        const est =
          ((requests * inputTokens) / 1_000_000) * candidate.inputPer1mUsd +
          ((requests * outputTokens) / 1_000_000) * candidate.outputPer1mUsd;
        const pct = totalCost > 0 ? Math.round(((totalCost - est) / totalCost) * 100) : 0;
        return { model: candidate, est, diff: totalCost - est, pct };
      })
      .filter((entry) => entry.est < totalCost)
      .sort((a, b) => a.est - b.est)
      .slice(0, 3);
  }, [models, activeModel, valid, totalCost, requests, inputTokens, outputTokens]);

  const sliderReq = Math.min(250000, Math.max(1000, valid ? requests : 10000));
  const sliderIn = Math.min(16000, Math.max(100, valid ? inputTokens : 1000));
  const sliderOut = Math.min(4000, Math.max(0, valid ? outputTokens : 500));

  if (!activeModel) return null;

  return (
    <section
      id="calculator"
      className="border-t border-[var(--border-default)] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <Reveal>
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-6">
            <div>
              <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Rate calculator
              </h2>
              <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">
                Drag sliders or enter exact volume to inspect live USD list costs.
              </p>
            </div>
            <div className="flex items-center gap-4 text-[12.5px]">
              <button
                type="button"
                onClick={() => {
                  setRequestsRaw(DEFAULT_REQUESTS);
                  setInputTokensRaw(DEFAULT_INPUT);
                  setOutputTokensRaw(DEFAULT_OUTPUT);
                  setSelectedSlug(defaultSlug);
                }}
                className="inline-flex cursor-pointer items-center gap-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setRequestsRaw("");
                  setInputTokensRaw("");
                  setOutputTokensRaw("");
                }}
                className="cursor-pointer text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
              >
                Clear values
              </button>
            </div>
          </div>
        </Reveal>

        <Reveal delayMs={80}>
          <SpotlightSurface className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)]">
            {/* Input + Slider strip */}
            <div className="grid gap-5 border-b border-[var(--border-default)] p-5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2 lg:col-span-1">
                <label
                  htmlFor="quick-calc-model"
                  className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]"
                >
                  Model
                </label>
                <select
                  id="quick-calc-model"
                  value={selectedSlug}
                  onChange={(e) => setSelectedSlug(e.target.value)}
                  className="h-9 w-full cursor-pointer rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 text-[13.5px] text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)]/20"
                >
                  {groupedModels.map(([providerId, items]) => (
                    <optgroup key={providerId} label={PROVIDER_LABELS[providerId]}>
                      {items.map((item) => (
                        <option key={item.modelSlug} value={item.modelSlug}>
                          {item.displayName}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <p className="mt-2 font-mono text-[11px] text-[var(--text-subtle)]">
                  {activeModel.providerLabel} · {activeModel.chatTier}
                </p>
              </div>

              <div>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="quick-calc-requests"
                    className="text-[12px] font-medium text-[var(--text-secondary)]"
                  >
                    Monthly requests
                  </label>
                  <span className="font-mono text-[11px] text-[var(--text-subtle)]">
                    {valid ? formatCompactNumber(requests) : "—"}
                  </span>
                </div>
                <input
                  id="quick-calc-requests"
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  value={requestsRaw}
                  onChange={(e) => setRequestsRaw(e.target.value)}
                  placeholder="10000"
                  className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 font-mono text-[13.5px] tabular-nums text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)]/20"
                />
                <input
                  type="range"
                  aria-label="Monthly requests slider"
                  min={1000}
                  max={250000}
                  step={1000}
                  value={sliderReq}
                  onChange={(e) => setRequestsRaw(e.target.value)}
                  className="tl-slider mt-3"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="quick-calc-input-tokens"
                    className="text-[12px] font-medium text-[var(--text-secondary)]"
                  >
                    Avg input tokens
                  </label>
                  <span className="font-mono text-[11px] text-[var(--text-subtle)]">
                    {valid ? inputTokens.toLocaleString("en-US") : "—"}
                  </span>
                </div>
                <input
                  id="quick-calc-input-tokens"
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  value={inputTokensRaw}
                  onChange={(e) => setInputTokensRaw(e.target.value)}
                  placeholder="1000"
                  className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 font-mono text-[13.5px] tabular-nums text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)]/20"
                />
                <input
                  type="range"
                  aria-label="Average input tokens slider"
                  min={100}
                  max={16000}
                  step={100}
                  value={sliderIn}
                  onChange={(e) => setInputTokensRaw(e.target.value)}
                  className="tl-slider mt-3"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="quick-calc-output-tokens"
                    className="text-[12px] font-medium text-[var(--text-secondary)]"
                  >
                    Avg output tokens
                  </label>
                  <span className="font-mono text-[11px] text-[var(--text-subtle)]">
                    {valid ? outputTokens.toLocaleString("en-US") : "—"}
                  </span>
                </div>
                <input
                  id="quick-calc-output-tokens"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={outputTokensRaw}
                  onChange={(e) => setOutputTokensRaw(e.target.value)}
                  placeholder="500"
                  className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 font-mono text-[13.5px] tabular-nums text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)]/20"
                />
                <input
                  type="range"
                  aria-label="Average output tokens slider"
                  min={0}
                  max={4000}
                  step={50}
                  value={sliderOut}
                  onChange={(e) => setOutputTokensRaw(e.target.value)}
                  className="tl-slider mt-3"
                />
              </div>
            </div>

            {/* Rolling Calculated Readout */}
            <div className="grid divide-y divide-[var(--border-subtle)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              <div className="p-5">
                <p className="text-[12px] text-[var(--text-muted)]">Input cost</p>
                <p className="mt-1 font-mono text-xl font-medium tabular-nums text-[var(--text-primary)]">
                  {inputCost !== null ? (
                    <AnimatedNumber value={inputCost} format={formatUsd} />
                  ) : (
                    "—"
                  )}
                </p>
                <p className="mt-1 font-mono text-[11.5px] text-[var(--text-subtle)]">
                  {formatRate(activeModel.inputPer1mUsd)} / 1M tokens
                </p>
              </div>

              <div className="p-5">
                <p className="text-[12px] text-[var(--text-muted)]">Output cost</p>
                <p className="mt-1 font-mono text-xl font-medium tabular-nums text-[var(--text-primary)]">
                  {outputCost !== null ? (
                    <AnimatedNumber value={outputCost} format={formatUsd} />
                  ) : (
                    "—"
                  )}
                </p>
                <p className="mt-1 font-mono text-[11.5px] text-[var(--text-subtle)]">
                  {formatRate(activeModel.outputPer1mUsd)} / 1M tokens
                </p>
              </div>

              <div className="p-5">
                <p className="text-[12px] text-[var(--text-muted)]">Monthly total</p>
                <p
                  data-testid="quick-calc-total"
                  className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]"
                >
                  {totalCost !== null ? (
                    <AnimatedNumber value={totalCost} format={formatUsd} />
                  ) : (
                    "—"
                  )}
                </p>
                <p className="mt-1 font-mono text-[11.5px] text-[var(--text-subtle)]">
                  {valid
                    ? `${formatCompactNumber(requests * (inputTokens + outputTokens))} tokens/mo`
                    : "Enter positive volumes"}
                </p>
              </div>

              <div className="p-5">
                <p className="text-[12px] text-[var(--text-muted)]">24h Batch API</p>
                <p className="mt-1 font-mono text-xl font-medium tabular-nums text-[var(--positive)]">
                  {batchCost !== null ? (
                    <AnimatedNumber value={batchCost} format={formatUsd} />
                  ) : (
                    <span className="text-[var(--text-subtle)]">—</span>
                  )}
                </p>
                <p className="mt-1 font-mono text-[11.5px] text-[var(--text-subtle)]">
                  {activeModel.supportsBatchApi
                    ? "Published async tier"
                    : "Not published for model"}
                </p>
              </div>
            </div>

            {/* Live animated proportional cost split & batch comparison bars */}
            {valid && totalCost !== null && totalCost > 0 && (
              <div className="grid gap-4 border-t border-[var(--border-subtle)] px-5 py-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)]">
                    <span>Input {inputSharePct}%</span>
                    <span>Output {100 - inputSharePct}%</span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                    <div
                      style={{ width: `${inputSharePct}%` }}
                      className="h-full bg-[var(--text-primary)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    />
                    <div
                      style={{ width: `${100 - inputSharePct}%` }}
                      className="h-full bg-[var(--text-subtle)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)]">
                    <span>Batch vs standard</span>
                    <span className={batchCost !== null ? "text-[var(--positive)]" : ""}>
                      {batchCost !== null
                        ? `${batchRatioPct}% of list rate`
                        : "Standard only"}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                    <div
                      style={{ width: `${batchCost !== null ? batchRatioPct : 100}%` }}
                      className={
                        batchCost !== null
                          ? "h-full rounded-full bg-[var(--positive)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                          : "h-full rounded-full bg-[var(--text-subtle)]/50 transition-all duration-300"
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Model metadata line */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-5 py-2.5 text-[12px] text-[var(--text-muted)]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11.5px]">
                <span>Context {formatCompactNumber(activeModel.contextWindowTokens)}</span>
                <span>
                  Cache read{" "}
                  {activeModel.supportsPromptCaching
                    ? `${formatRate(activeModel.cachedInputPer1mUsd)}/1M`
                    : "—"}
                </span>
                <span>Verified {snapshotDate}</span>
              </div>
              <a
                href={activeModel.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex items-center gap-1 text-[12px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                Official pricing
                <ExternalLink
                  className="h-3 w-3 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </a>
            </div>

            {/* Interactive comparison rows — click any row to inspect that model live */}
            {lowerCostAlternatives.length > 0 && (
              <div className="border-t border-[var(--border-default)] px-5 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5">
                  <p className="text-[12.5px] font-medium text-[var(--text-secondary)]">
                    Lowest published rates at this exact volume
                  </p>
                  <span className="text-[11.5px] text-[var(--text-subtle)]">
                    Click any model to load its rates · evaluate quality before switching
                  </span>
                </div>
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {lowerCostAlternatives.map(({ model, est, diff, pct }) => (
                    <li key={model.modelSlug}>
                      <button
                        type="button"
                        onClick={() => setSelectedSlug(model.modelSlug)}
                        className="group flex w-full cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 px-2 py-2.5 text-left text-[13px] transition-colors hover:bg-[var(--bg-surface-subtle)]"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-[var(--text-primary)] group-hover:underline group-hover:underline-offset-2">
                            {model.displayName}
                          </span>
                          <span className="ml-2 text-[12px] text-[var(--text-muted)]">
                            {model.providerLabel}
                          </span>
                          <span className="ml-2 font-mono text-[11.5px] text-[var(--text-subtle)]">
                            {model.chatTier}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-baseline gap-3 font-mono tabular-nums">
                          <span className="text-[13px] text-[var(--text-primary)]">
                            <AnimatedNumber value={est} format={formatUsd} durationMs={260} />/mo
                          </span>
                          <span className="text-[12px] text-[var(--positive)]">
                            −{formatUsd(diff)} ({pct}%)
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </SpotlightSurface>

          <div className="mt-4 flex justify-end">
            <Link
              href="/analyze"
              className="group inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-opacity hover:opacity-75"
            >
              Run a multi-workload audit with caching &amp; routing
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
