"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ExternalLink,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type {
  PricingChangeLog,
  PricingModel,
  PricingProvider,
  PricingSnapshot,
  PricingSource,
} from "@/lib/catalog/types";
import type {
  ProviderId,
  QualityTier,
  TaskType,
} from "@/lib/schemas/workload-constants";
import {
  PROVIDER_LABELS,
  TASK_TYPE_LABELS,
  TASK_TYPE_VALUES,
} from "@/lib/schemas/workload-constants";
import { cn, formatCompactNumber } from "@/lib/utils";
import { ProviderBadgeIcon } from "@/components/analyze/provider-badge-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface CatalogExplorerRow {
  readonly model: PricingModel;
  readonly pricing: PricingSnapshot;
  readonly qualityByTask: Record<TaskType, QualityTier | "restricted">;
}

export function ModelCatalogExplorer({
  rows,
  providers,
  sources,
  changeLogs,
  snapshotId,
  pricingVersion,
}: {
  rows: readonly CatalogExplorerRow[];
  providers: readonly PricingProvider[];
  sources: readonly PricingSource[];
  changeLogs: readonly PricingChangeLog[];
  snapshotId: string;
  pricingVersion: string;
}) {
  const [query, setQuery] = React.useState("");
  const [providerFilter, setProviderFilter] = React.useState<ProviderId | "all">("all");
  const [tierFilter, setTierFilter] = React.useState<"all" | "flagship" | "mid_tier" | "smallest">("all");
  const [requireCache, setRequireCache] = React.useState(false);
  const [requireBatch, setRequireBatch] = React.useState(false);
  const [requireTools, setRequireTools] = React.useState(false);
  const [sortBy, setSortBy] = React.useState<"provider" | "input_asc" | "output_asc" | "context_desc">("input_asc");
  const [selectedSlugs, setSelectedSlugs] = React.useState<string[]>([]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((row) => {
      if (providerFilter !== "all" && row.model.providerId !== providerFilter) return false;
      if (tierFilter !== "all" && row.model.tierClass !== tierFilter) return false;
      if (requireCache && !row.model.supportsPromptCaching) return false;
      if (requireBatch && !row.model.supportsBatchApi) return false;
      if (requireTools && !row.model.supportsToolCalling) return false;
      if (q) {
        const hay = `${row.model.displayName} ${row.model.modelSlug} ${row.model.modelFamily} ${PROVIDER_LABELS[row.model.providerId]} ${row.model.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === "input_asc") {
      return [...list].sort(
        (a, b) => (a.pricing.inputPer1mUsd ?? 9999) - (b.pricing.inputPer1mUsd ?? 9999),
      );
    }
    if (sortBy === "output_asc") {
      return [...list].sort(
        (a, b) => (a.pricing.outputPer1mUsd ?? 9999) - (b.pricing.outputPer1mUsd ?? 9999),
      );
    }
    if (sortBy === "context_desc") {
      return [...list].sort(
        (a, b) => b.model.contextWindowTokens - a.model.contextWindowTokens,
      );
    }
    return list;
  }, [rows, query, providerFilter, tierFilter, requireCache, requireBatch, requireTools, sortBy]);

  const comparedRows = React.useMemo(
    () =>
      selectedSlugs
        .map((slug) => rows.find((r) => r.model.modelSlug === slug))
        .filter((r): r is CatalogExplorerRow => Boolean(r)),
    [rows, selectedSlugs],
  );

  function toggleCompare(slug: string) {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((item) => item !== slug);
      if (prev.length >= 3) return [...prev.slice(1), slug];
      return [...prev, slug];
    });
  }

  function resetFilters() {
    setQuery("");
    setProviderFilter("all");
    setTierFilter("all");
    setRequireCache(false);
    setRequireBatch(false);
    setRequireTools(false);
  }

  const hasActiveFilters =
    Boolean(query.trim()) ||
    providerFilter !== "all" ||
    tierFilter !== "all" ||
    requireCache ||
    requireBatch ||
    requireTools;

  return (
    <div className="space-y-6">
      <Tabs defaultValue="models">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList aria-label="Catalog sections">
            <TabsTrigger value="models">Models &amp; Pricing ({rows.length})</TabsTrigger>
            <TabsTrigger value="sources">Sources &amp; Provenance ({sources.length})</TabsTrigger>
            <TabsTrigger value="changelog">Price Change Log ({changeLogs.length})</TabsTrigger>
          </TabsList>

          <p className="font-mono text-xs text-[var(--text-muted)]">
            Snapshot: <span className="text-[var(--text-primary)]">{snapshotId}</span> · {pricingVersion}
          </p>
        </div>

        {/* TAB 1: Models & Side-by-Side Comparison */}
        <TabsContent value="models" className="space-y-5">
          {/* Filter Bar */}
          <Card>
            <CardContent className="space-y-4 pt-5">
              <div className="grid gap-3 md:grid-cols-12 md:items-center">
                <div className="relative md:col-span-5">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]"
                    aria-hidden="true"
                  />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search model name, ID, family, or provider..."
                    aria-label="Search models"
                    className="pl-9"
                  />
                </div>

                <div className="md:col-span-4">
                  <select
                    aria-label="Filter by provider"
                    value={providerFilter}
                    onChange={(e) => setProviderFilter(e.target.value as ProviderId | "all")}
                    className="flex h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus-visible:border-[var(--accent-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/30"
                  >
                    <option value="all">All {providers.length} providers</option>
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.displayName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <select
                    aria-label="Sort models"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as
                          | "provider"
                          | "input_asc"
                          | "output_asc"
                          | "context_desc",
                      )
                    }
                    className="flex h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus-visible:border-[var(--accent-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/30"
                  >
                    <option value="input_asc">Sort: Lowest Input $/1M</option>
                    <option value="output_asc">Sort: Lowest Output $/1M</option>
                    <option value="context_desc">Sort: Largest Context</option>
                    <option value="provider">Sort: Provider Order</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <SlidersHorizontal className="mr-1 h-3.5 w-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
                  {(
                    [
                      ["all", "All Tiers"],
                      ["flagship", "Flagship"],
                      ["mid_tier", "Mid-tier"],
                      ["smallest", "Compact"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={tierFilter === val}
                      onClick={() => setTierFilter(val)}
                      className={cn(
                        "cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                        tierFilter === val
                          ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                          : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                      )}
                    >
                      {label}
                    </button>
                  ))}

                  <span className="mx-1 h-4 w-px bg-[var(--border-default)]" aria-hidden="true" />

                  <button
                    type="button"
                    aria-pressed={requireCache}
                    onClick={() => setRequireCache((v) => !v)}
                    className={cn(
                      "cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                      requireCache
                        ? "border-[var(--text-primary)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]"
                        : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                    )}
                  >
                    Prompt Cache
                  </button>
                  <button
                    type="button"
                    aria-pressed={requireBatch}
                    onClick={() => setRequireBatch((v) => !v)}
                    className={cn(
                      "cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                      requireBatch
                        ? "border-[var(--text-primary)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]"
                        : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                    )}
                  >
                    Batch API 50%
                  </button>
                  <button
                    type="button"
                    aria-pressed={requireTools}
                    onClick={() => setRequireTools((v) => !v)}
                    className={cn(
                      "cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                      requireTools
                        ? "border-[var(--text-primary)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]"
                        : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                    )}
                  >
                    Tool Calling
                  </button>
                </div>

                <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                  <span>
                    Showing <strong className="text-[var(--text-primary)]">{filtered.length}</strong> of {rows.length}
                  </span>
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="cursor-pointer font-medium text-[var(--accent-text)] hover:underline"
                    >
                      Clear filters
                    </button>
                  ) : null}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Side-by-Side Comparison Tray */}
          {comparedRows.length > 0 ? (
            <Card className="border-[var(--accent-border)] bg-[var(--accent-soft)]/35">
              <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-[var(--accent-border)] pb-3">
                <div>
                  <CardTitle className="text-sm font-semibold">
                    Side-by-Side Model Comparison ({comparedRows.length}/3 selected)
                  </CardTitle>
                  <p className="text-xs text-[var(--text-muted)]">
                    Published USD rates per 1M tokens. Unmeasured latencies are shown as — rather than estimated.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedSlugs([])}
                >
                  Clear comparison
                </Button>
              </CardHeader>
              <CardContent className="pt-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Metric</TableHead>
                      {comparedRows.map((row) => (
                        <TableHead key={row.model.modelSlug} className="normal-case tracking-normal text-[var(--text-primary)]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans text-xs font-semibold">
                              {row.model.displayName}
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove ${row.model.displayName} from comparison`}
                              onClick={() => toggleCompare(row.model.modelSlug)}
                              className="cursor-pointer rounded p-0.5 text-[var(--text-subtle)] hover:text-[var(--danger)]"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell className="text-xs font-medium text-[var(--text-muted)]">Provider</TableCell>
                      {comparedRows.map((r) => (
                        <TableCell key={r.model.modelSlug} className="text-xs">
                          {PROVIDER_LABELS[r.model.providerId]}
                        </TableCell>
                      ))}
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs font-medium text-[var(--text-muted)]">Input / Output ($/1M)</TableCell>
                      {comparedRows.map((r) => (
                        <TableCell key={r.model.modelSlug} className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                          {r.pricing.inputPer1mUsd !== null && r.pricing.outputPer1mUsd !== null
                            ? `$${r.pricing.inputPer1mUsd.toFixed(3)} / $${r.pricing.outputPer1mUsd.toFixed(2)}`
                            : "Unavailable"}
                        </TableCell>
                      ))}
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs font-medium text-[var(--text-muted)]">Cached Input Read ($/1M)</TableCell>
                      {comparedRows.map((r) => (
                        <TableCell key={r.model.modelSlug} className="font-mono text-xs">
                          {r.pricing.cachedInputReadPer1mUsd !== null
                            ? `$${r.pricing.cachedInputReadPer1mUsd.toFixed(3)}`
                            : "—"}
                        </TableCell>
                      ))}
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs font-medium text-[var(--text-muted)]">Batch Input / Output ($/1M)</TableCell>
                      {comparedRows.map((r) => (
                        <TableCell key={r.model.modelSlug} className="font-mono text-xs">
                          {r.pricing.batchInputPer1mUsd !== null && r.pricing.batchOutputPer1mUsd !== null
                            ? `$${r.pricing.batchInputPer1mUsd.toFixed(3)} / $${r.pricing.batchOutputPer1mUsd.toFixed(2)}`
                            : "Not supported"}
                        </TableCell>
                      ))}
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs font-medium text-[var(--text-muted)]">Context Window</TableCell>
                      {comparedRows.map((r) => (
                        <TableCell key={r.model.modelSlug} className="font-mono text-xs">
                          {formatCompactNumber(r.model.contextWindowTokens)} tokens
                        </TableCell>
                      ))}
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs font-medium text-[var(--text-muted)]">Measured Latency</TableCell>
                      {comparedRows.map((r) => (
                        <TableCell key={r.model.modelSlug} className="font-mono text-xs text-[var(--text-subtle)]">
                          {r.model.measuredLatencyMs ? `${r.model.measuredLatencyMs} ms` : "— (unmeasured)"}
                        </TableCell>
                      ))}
                    </TableRow>
                    {TASK_TYPE_VALUES.slice(0, 3).map((task) => (
                      <TableRow key={task}>
                        <TableCell className="text-xs font-medium text-[var(--text-muted)]">
                          Tier · {TASK_TYPE_LABELS[task]}
                        </TableCell>
                        {comparedRows.map((r) => (
                          <TableCell key={r.model.modelSlug}>
                            <Badge
                              variant={
                                r.qualityByTask[task] === "unverified"
                                  ? "warning"
                                  : r.qualityByTask[task] === "frontier"
                                    ? "navy"
                                    : "accent"
                              }
                            >
                              {r.qualityByTask[task]}
                            </Badge>
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : (
            <div className="rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-muted)]">
              Select up to <strong className="text-[var(--text-primary)]">3 models</strong> using the <span className="font-medium text-[var(--accent-text)]">Compare</span> toggle on any row below to inspect rates, cache floors, batch support, and quality tiers side-by-side.
            </div>
          )}

          {/* Main Pricing Table */}
          {filtered.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                No models match the active filters
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Adjust search keywords or clear provider/capability toggles to view all {rows.length} models.
              </p>
              <Button type="button" variant="outline" size="sm" className="mt-4" onClick={resetFilters}>
                Reset filters
              </Button>
            </Card>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Compare</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Input / 1M</TableHead>
                  <TableHead>Output / 1M</TableHead>
                  <TableHead>Cache Read</TableHead>
                  <TableHead>Batch API</TableHead>
                  <TableHead>Context</TableHead>
                  <TableHead>Chat Tier</TableHead>
                  <TableHead>Source</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((row) => {
                  const isSelected = selectedSlugs.includes(row.model.modelSlug);
                  const chatTier = row.qualityByTask.chat;
                  return (
                    <TableRow
                      key={row.model.modelSlug}
                      className={cn(isSelected && "bg-[var(--accent-soft)]/50")}
                    >
                      <TableCell>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => toggleCompare(row.model.modelSlug)}
                          className={cn(
                            "inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors",
                            isSelected
                              ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                              : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-text)]",
                          )}
                        >
                          {isSelected ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                          {isSelected ? "Added" : "Compare"}
                        </button>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-[var(--text-primary)]">
                          {row.model.displayName}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-[var(--text-subtle)]">
                          {row.model.modelSlug}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <span className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                          <ProviderBadgeIcon provider={row.model.providerId} size="sm" />
                          {PROVIDER_LABELS[row.model.providerId]}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs font-medium tabular-nums text-[var(--text-primary)]">
                        {row.pricing.inputPer1mUsd !== null
                          ? `$${row.pricing.inputPer1mUsd.toFixed(3)}`
                          : "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs font-medium tabular-nums text-[var(--text-primary)]">
                        {row.pricing.outputPer1mUsd !== null
                          ? `$${row.pricing.outputPer1mUsd.toFixed(2)}`
                          : "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums">
                        {row.pricing.cachedInputReadPer1mUsd !== null ? (
                          <span className="text-[var(--text-secondary)]">
                            ${row.pricing.cachedInputReadPer1mUsd.toFixed(3)}
                          </span>
                        ) : (
                          <span className="text-[var(--text-subtle)]">—</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs">
                        {row.model.supportsBatchApi && row.pricing.batchDiscountRate > 0 ? (
                          <span className="text-[var(--positive)]">
                            {Math.round(row.pricing.batchDiscountRate * 100)}% off
                          </span>
                        ) : (
                          <span className="text-[var(--text-subtle)]">—</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                        {formatCompactNumber(row.model.contextWindowTokens)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            chatTier === "unverified"
                              ? "warning"
                              : chatTier === "frontier"
                                ? "navy"
                                : chatTier === "strong"
                                  ? "accent"
                                  : "neutral"
                          }
                        >
                          {chatTier}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <a
                          href={row.pricing.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline"
                        >
                          Docs
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        {/* TAB 2: Pricing Sources & Provenance */}
        <TabsContent value="sources">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Provider</TableHead>
                <TableHead>Source ID</TableHead>
                <TableHead>Verification Status</TableHead>
                <TableHead>Last Verified (UTC)</TableHead>
                <TableHead>Conditions &amp; Notes</TableHead>
                <TableHead>Official Page</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sources.map((src) => (
                <TableRow key={src.sourceId}>
                  <TableCell className="whitespace-nowrap font-medium text-[var(--text-primary)]">
                    <span className="inline-flex items-center gap-2">
                      <ProviderBadgeIcon provider={src.providerId} size="sm" />
                      {PROVIDER_LABELS[src.providerId]}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-[11px] text-[var(--text-muted)]">
                    {src.sourceId}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Badge
                      variant={
                        src.verificationMethod === "official_docs_verified"
                          ? "emerald"
                          : "neutral"
                      }
                    >
                      {src.verificationMethod === "official_docs_verified"
                        ? "Re-verified 2026-12-19"
                        : "Carry-forward (Dec 17)"}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs text-[var(--text-secondary)]">
                    {src.lastCheckedAt.slice(0, 10)}
                  </TableCell>
                  <TableCell className="max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
                    {src.notes}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <a
                      href={src.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline"
                    >
                      Pricing URL
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>

        {/* TAB 3: Pricing Change Log */}
        <TabsContent value="changelog">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Effective Date</TableHead>
                <TableHead>Snapshot</TableHead>
                <TableHead>Model / Provider</TableHead>
                <TableHead>Change</TableHead>
                <TableHead>Previous → New</TableHead>
                <TableHead>Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {changeLogs.map((entry) => (
                <TableRow key={entry.changeId}>
                  <TableCell className="whitespace-nowrap font-mono text-xs text-[var(--text-secondary)]">
                    {entry.effectiveDate}
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-[11px] text-[var(--text-muted)]">
                    {entry.snapshotId}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="text-xs font-medium text-[var(--text-primary)]">
                      {entry.modelSlug}
                    </div>
                    <div className="text-[11px] text-[var(--text-subtle)]">
                      {PROVIDER_LABELS[entry.providerId]}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Badge variant={entry.changeType === "added" ? "accent" : "neutral"}>
                      {entry.fieldChanged}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">
                    <span className="text-[var(--text-subtle)]">
                      {entry.previousValue ?? "—"}
                    </span>
                    {" → "}
                    <span className="font-semibold text-[var(--text-primary)]">
                      {entry.newValue ?? "—"}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-md text-xs text-[var(--text-muted)]">
                    {entry.reason}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
      </Tabs>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] p-5">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Ready to model your actual traffic volume?
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Run a deterministic cost audit with your request counts, prompt caching share, and batch SLA—no login required.
          </p>
        </div>
        <Button asChild variant="accent" size="md">
          <Link href="/analyze">
            Open Cost Calculator
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
