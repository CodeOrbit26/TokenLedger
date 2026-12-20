"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Download,
  Edit3,
  Layers,
  Printer,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { brandConfig } from "@/config/brand";
import { formatCurrencyAmount } from "@/lib/engine/fx";
import { formatCostPerRequest } from "@/lib/reports/summary-helpers";
import type { PublicReportProjection } from "@/lib/reports/sanitize";
import type { OptimizationReport } from "@/lib/schemas/report";
import { createDefaultFieldProvenance } from "@/lib/schemas/workload";
import { formatCompactNumber } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Reveal, RevealGroup, RevealItem, SpotlightSurface } from "@/components/ui/motion";
import {
  LeverContributionChart,
  SpendComparisonChart,
  type LeverChartDatum,
  type SpendComparisonDatum,
} from "@/components/ui/charts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MetricDisplay } from "@/components/ui/metric-display";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { AssumptionsConfidencePanel } from "@/components/results/assumptions-confidence-panel";
import { LeadCaptureCard } from "@/components/results/lead-capture-card";
import { ShareReportDialog } from "@/components/results/share-report-dialog";
import { WorkloadBreakdownSection } from "@/components/results/workload-breakdown-section";

type ReportLike = OptimizationReport | PublicReportProjection;

const DRAFT_STORAGE_KEY = "tokenledger_analyze_draft_v2";

export function ResultsDashboard({
  report,
  mode,
}: {
  report: ReportLike;
  mode: "private" | "public";
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [recalculating, setRecalculating] = React.useState(false);
  const currency = report.currency ?? "USD";

  const formattedDate = React.useMemo(() => {
    try {
      return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(new Date(report.calculatedAt));
    } catch {
      return report.pricingSnapshotDate;
    }
  }, [report.calculatedAt, report.pricingSnapshotDate]);

  const tokenTelemetry = React.useMemo(() => {
    const lines = report.inputLines ?? [];
    if (lines.length === 0) {
      return null;
    }

    let totalRequests = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalCacheableInputTokens = 0;

    for (const line of lines) {
      const req = line.monthlyRequests;
      const inTok = req * line.avgInputTokens;
      const outTok = req * line.avgOutputTokens;
      totalRequests += req;
      totalInputTokens += inTok;
      totalOutputTokens += outTok;
      totalCacheableInputTokens += inTok * line.repeatedPrefixShare;
    }

    const cacheableSharePct =
      totalInputTokens > 0
        ? Math.round((totalCacheableInputTokens / totalInputTokens) * 100)
        : 0;

    return {
      totalRequests,
      totalInputTokens,
      totalOutputTokens,
      totalTokens: totalInputTokens + totalOutputTokens,
      cacheableSharePct,
    };
  }, [report.inputLines]);

  function handleEditWorkload() {
    if (report.inputLines && report.inputLines.length > 0) {
      const mappedLines = report.inputLines.map((line, index) => ({
        id: line.id ?? `edit_${index}_${Date.now().toString(36)}`,
        label: line.label,
        provider: line.provider,
        modelSlug: line.modelSlug,
        monthlyRequests: line.monthlyRequests,
        avgInputTokens: line.avgInputTokens,
        avgOutputTokens: line.avgOutputTokens,
        taskType: line.taskType,
        qualityRequirement: line.qualityRequirement,
        repeatedPrefixShare: line.repeatedPrefixShare,
        batchEligibleShare: line.batchEligibleShare,
        region: line.region ?? "global",
        offPeakShare: line.offPeakShare ?? 0,
        latencySlaMs: line.latencySlaMs ?? null,
        tokenReductionShare: line.tokenReductionShare ?? 0,
        outputReductionShare: line.outputReductionShare ?? 0,
        requireToolCalling: line.requireToolCalling ?? false,
        requireStructuredOutput: line.requireStructuredOutput ?? false,
        fieldProvenance:
          line.fieldProvenance ?? createDefaultFieldProvenance("explicit"),
      }));

      try {
        window.localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({
            activeStep: "details",
            intakeMode: "manual",
            currency,
            rankingObjective: report.rankingObjective ?? "best_cost_quality",
            plainDescription: "",
            lines: mappedLines,
            activeProviderLineIndex: 0,
            expandedIds: mappedLines.map((l) => l.id),
            confirmedReview: false,
          }),
        );
      } catch {
        // Ignore storage errors cleanly.
      }
    }
    router.push("/analyze");
  }

  async function handleRecalculate() {
    if (!report.inputLines?.length) {
      handleEditWorkload();
      return;
    }
    setRecalculating(true);
    try {
      const response = await fetch("/api/reports/recalculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportPublicId: report.publicId }),
      });

      const payload = (await response.json()) as {
        report?: { publicId: string; pricingVersion?: string };
        shareEditToken?: string;
        error?: { message?: string };
      };

      if (!response.ok || !payload.report?.publicId) {
        pushToast({
          title: "Recalculation failed",
          description:
            payload.error?.message ?? "Please try editing the workload directly.",
          variant: "error",
        });
        return;
      }

      if (payload.shareEditToken) {
        try {
          window.sessionStorage.setItem(
            `tokenledger_share_token_${payload.report.publicId}`,
            payload.shareEditToken,
          );
        } catch {
          // Ignore storage restrictions cleanly.
        }
      }

      pushToast({
        title: "Report recalculated",
        description: `Applied latest catalog rates (${payload.report.pricingVersion ?? report.pricingVersion}).`,
        variant: "success",
      });
      router.push(`/results/${payload.report.publicId}`);
    } catch {
      pushToast({
        title: "Network error",
        description: "Unable to reach recalculation endpoint.",
        variant: "error",
      });
    } finally {
      setRecalculating(false);
    }
  }

  const leverChartData: LeverChartDatum[] = [
    {
      name: "Model sizing",
      savingsUsd: report.leverBreakdown.modelDowngradeUsd,
      fill: "var(--chart-1)",
    },
    {
      name: "Prompt caching",
      savingsUsd: report.leverBreakdown.promptCachingUsd,
      fill: "var(--chart-2)",
    },
    {
      name: "Batch API (24h)",
      savingsUsd: report.leverBreakdown.batchPricingUsd,
      fill: "var(--chart-3)",
    },
    {
      name: "Model routing",
      savingsUsd: report.leverBreakdown.routingUsd,
      fill: "var(--chart-4)",
    },
  ];

  const spendChartData: SpendComparisonDatum[] = [
    {
      stage: "Current Spend",
      monthlyUsd: report.currentMonthlyUsd,
      fill: "var(--chart-1)",
    },
    {
      stage: "Core Optimized",
      monthlyUsd: report.optimizedMonthlyUsd,
      fill: "var(--chart-2)",
    },
    {
      stage: "Meterline (-20%)",
      monthlyUsd: report.meterlineMonthlyUsd,
      fill: "var(--chart-4)",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Main Report Header */}
      <div className="flex flex-col gap-4 border-b border-[var(--border-default)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {mode === "public" ? (
              <Badge variant="neutral">Public Shareable Report (PII stripped)</Badge>
            ) : null}
            <span className="inline-flex items-center gap-1 font-mono text-xs text-[var(--text-muted)]">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {formattedDate}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-xs text-[var(--text-muted)]">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              {report.lines.length}{" "}
              {report.lines.length === 1 ? "workload" : "workloads"}
            </span>
          </div>

          <h1 className="mt-2.5 font-sans text-2xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[1.75rem]">
            {report.reportTitle}
          </h1>
          <p className="mt-1 font-mono text-xs text-[var(--text-subtle)]">
            Report ID: {report.publicId} · Pricing {report.pricingVersion} ·{" "}
            {currency} display · Modeled estimate (non-production billing telemetry)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleEditWorkload}
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit workload
          </Button>

          {mode === "private" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={recalculating}
              onClick={handleRecalculate}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${recalculating ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {recalculating ? "Recalculating..." : "Recalculate"}
            </Button>
          ) : null}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <a href={`/api/reports/${report.publicId}/export?format=csv`}>
                  Download CSV ledger
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={`/api/reports/${report.publicId}/export?format=json`}>
                  Download JSON audit
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => window.print()}>
                <Printer className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                Print / Save PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <ShareReportDialog
            publicId={report.publicId}
            annualSavingsUsd={report.annualSavingsUsd}
            savingsPercentage={report.savingsPercentage}
          />

          {mode === "private" ? (
            <Button asChild variant="secondary" size="sm">
              <Link href={`/report/${report.publicId}`}>View public URL</Link>
            </Button>
          ) : (
            <Button asChild variant="accent" size="sm">
              <Link href="/analyze">
                Analyze workload
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {report.fxDisclaimer ? (
        <Alert variant="info" title={`Currency Conversion Notice (${currency})`}>
          {report.fxDisclaimer}
        </Alert>
      ) : null}

      {/* 5 Headline Financial KPI Displays — clean hairline strip */}
      <RevealGroup className="grid divide-y divide-[var(--border-subtle)] overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
        <RevealItem index={0} staggerMs={55} offsetY={20}>
          <MetricDisplay
            label="Current Monthly Spend"
            value={formatCurrencyAmount(report.currentMonthlyUsd, currency, 2)}
            animatedNumber={{
              value: report.currentMonthlyUsd,
              format: (n) => formatCurrencyAmount(n, currency, 2),
            }}
            caption="Est. unoptimized baseline"
            tone="default"
          />
        </RevealItem>
        <RevealItem index={1} staggerMs={55} offsetY={20}>
          <MetricDisplay
            label="Optimized Monthly Spend"
            value={formatCurrencyAmount(report.optimizedMonthlyUsd, currency, 2)}
            animatedNumber={{
              value: report.optimizedMonthlyUsd,
              format: (n) => formatCurrencyAmount(n, currency, 2),
            }}
            caption="Core levers applied"
            tone="accent"
          />
        </RevealItem>
        <RevealItem index={2} staggerMs={55} offsetY={20}>
          <MetricDisplay
            label="Monthly Savings"
            value={formatCurrencyAmount(report.monthlySavingsUsd, currency, 2)}
            animatedNumber={{
              value: report.monthlySavingsUsd,
              format: (n) => formatCurrencyAmount(n, currency, 2),
            }}
            caption="Est. net monthly reduction"
            tone="positive"
          />
        </RevealItem>
        <RevealItem index={3} staggerMs={55} offsetY={20}>
          <MetricDisplay
            label="Annual Savings"
            value={formatCurrencyAmount(report.annualSavingsUsd, currency, 0)}
            animatedNumber={{
              value: report.annualSavingsUsd,
              format: (n) => formatCurrencyAmount(n, currency, 0),
            }}
            caption="12-month projection"
            tone="dark"
          />
        </RevealItem>
        <RevealItem index={4} staggerMs={55} offsetY={20}>
          <MetricDisplay
            label="Savings Percentage"
            value={`${report.savingsPercentage}%`}
            animatedNumber={{
              value: report.savingsPercentage,
              format: (n) => `${n.toFixed(1).replace(/\.0$/, "")}%`,
            }}
            caption="Share of baseline spend"
            tone="accent"
          />
        </RevealItem>
      </RevealGroup>

      {/* Unit Economics, Token Consumption & Lever Impact Matrix */}
      <Reveal delayMs={60}>
        <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="border-b border-[var(--border-subtle)] px-5 py-2.5">
          <p className="text-[12px] font-medium text-[var(--text-muted)]">
            Unit economics &amp; token volume
          </p>
        </div>
        <div className="grid divide-y divide-[var(--border-subtle)] sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
          <div className="p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
              Est. Cost Per Request
            </p>
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
              {tokenTelemetry
                ? `${formatCostPerRequest(report.currentMonthlyUsd, tokenTelemetry.totalRequests)} → ${formatCostPerRequest(report.optimizedMonthlyUsd, tokenTelemetry.totalRequests)}`
                : "Provided per workload"}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {tokenTelemetry
                ? `${formatCompactNumber(tokenTelemetry.totalRequests)} monthly calls`
                : "Request totals aggregated"}
            </p>
          </div>

          <div className="p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
              Monthly Token Volume
            </p>
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
              {tokenTelemetry
                ? formatCompactNumber(tokenTelemetry.totalTokens)
                : "Catalog modeled"}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
              {tokenTelemetry
                ? `${formatCompactNumber(tokenTelemetry.totalInputTokens)} in · ${formatCompactNumber(tokenTelemetry.totalOutputTokens)} out`
                : "Input + output tokens"}
            </p>
          </div>

          <div className="p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
              Caching &amp; Batch Impact
            </p>
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--accent-primary)]">
              {formatCurrencyAmount(report.leverBreakdown.promptCachingUsd, currency, 2)} cache ·{" "}
              {formatCurrencyAmount(report.leverBreakdown.batchPricingUsd, currency, 2)} batch
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {tokenTelemetry
                ? `${tokenTelemetry.cacheableSharePct}% weighted input prefix share`
                : "Evaluated on target model balance"}
            </p>
          </div>

          <div className="p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
              Routing &amp; Committed Tier
            </p>
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
              {formatCurrencyAmount(report.leverBreakdown.routingUsd, currency, 2)} route ·{" "}
              {formatCurrencyAmount(report.leverBreakdown.meterlineCommittedUsd, currency, 2)} ML
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              30% modeled split · 20% Meterline scenario
            </p>
          </div>
        </div>
        </div>
      </Reveal>

      {/* Savings Threshold Guidance */}
      {report.savingsBand === "high" ? (
        <Alert
          variant="success"
          title={`High-savings workload: est. ${formatCurrencyAmount(report.meterlineAnnualSavingsUsd, currency, 0)}/yr combined with ${brandConfig.ownerName}`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[var(--text-secondary)]">
              Core optimization clears $1,000/month equivalent. Layering{" "}
              <strong className="text-[var(--text-primary)]">
                {brandConfig.ownerName}
              </strong>{" "}
              committed API capacity (assumed flat 20% discount off optimized
              rates) brings modeled monthly spend to{" "}
              <span className="font-mono font-semibold text-[var(--positive)]">
                {formatCurrencyAmount(report.meterlineMonthlyUsd, currency, 2)}/mo
              </span>
              , an incremental{" "}
              <span className="font-mono font-semibold text-[var(--positive)]">
                {formatCurrencyAmount(
                  report.meterlineAdditionalMonthlySavingsUsd,
                  currency,
                  2,
                )}
                /mo
              </span>{" "}
              assumption.
            </p>
            {mode === "private" ? (
              <Button asChild variant="accent" size="sm" className="shrink-0">
                <a href="#save-report">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Book Meterline call
                </a>
              </Button>
            ) : null}
          </div>
        </Alert>
      ) : null}

      {report.savingsBand === "minimal" ? (
        <Alert
          variant="info"
          title="Already cost-efficient setup — no inflated savings invented"
        >
          Modeled core savings remain under $50/month equivalent (
          {formatCurrencyAmount(report.monthlySavingsUsd, currency, 2)}/mo).
          Rather than overstating marginal gains, keep your active configuration
          and optionally enable price-drop alerts below.
        </Alert>
      ) : null}

      {report.savingsBand === "standard" ? (
        <Alert
          variant="info"
          title="Proportionate rollout path: self-serve levers first, committed capacity optional"
        >
          Applying model sizing, prompt caching, and batch changes reduces
          estimated spend by{" "}
          <span className="font-mono font-semibold text-[var(--text-primary)]">
            {formatCurrencyAmount(report.monthlySavingsUsd, currency, 2)}/mo
          </span>
          . At higher volume, {brandConfig.ownerName} committed capacity
          (assumed 20% commercial discount) projects an extra{" "}
          <span className="font-mono font-semibold text-[var(--text-primary)]">
            {formatCurrencyAmount(
              report.meterlineAdditionalMonthlySavingsUsd,
              currency,
              2,
            )}
            /mo
          </span>
          .
        </Alert>
      ) : null}

      {/* Interactive Visualizations with Chart & Strategy Views */}
      <Reveal>
        <Tabs defaultValue="both" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Savings Attribution &amp; Spend Scenarios
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Sequential non-double-counting allocation plus isolated single-lever counterfactuals.
            </p>
          </div>
          <TabsList aria-label="Chart layout filter">
            <TabsTrigger value="both">Split View</TabsTrigger>
            <TabsTrigger value="levers">Incremental Levers</TabsTrigger>
            <TabsTrigger value="trajectory">Spend Trajectory</TabsTrigger>
            {report.reportStrategyBreakdown?.length ? (
              <TabsTrigger value="strategies">7 Strategies</TabsTrigger>
            ) : null}
          </TabsList>
        </div>

        <TabsContent value="both" className="mt-0 grid gap-6 lg:grid-cols-2">
          <SpotlightSurface className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Incremental Savings by Lever
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Downgrade → Caching → Batch → Routing
                </p>
              </div>
              <span className="font-mono text-[11px] text-[var(--text-subtle)]">
                Core levers
              </span>
            </div>
            <div className="pt-4">
              <LeverContributionChart data={leverChartData} />
            </div>
          </SpotlightSurface>

          <SpotlightSurface className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Monthly Spend &amp; Committed Tier
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Verified self-serve vs. assumed 20% Meterline tier
                </p>
              </div>
              <span className="font-mono text-[11px] text-[var(--accent-text)]">
                Includes Meterline (-20%)
              </span>
            </div>
            <div className="pt-4">
              <SpendComparisonChart data={spendChartData} />
            </div>
          </SpotlightSurface>
        </TabsContent>

        <TabsContent value="levers" className="mt-0">
          <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Incremental Savings Breakdown (USD/month)
              </h3>
              <span className="font-mono text-[11px] text-[var(--text-subtle)]">
                Core levers
              </span>
            </div>
            <LeverContributionChart data={leverChartData} />
          </div>
        </TabsContent>

        <TabsContent value="trajectory" className="mt-0">
          <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Monthly Spend Comparison Across Optimization Tiers
              </h3>
              <span className="font-mono text-[11px] text-[var(--accent-text)]">
                Self-serve + Committed
              </span>
            </div>
            <SpendComparisonChart data={spendChartData} />
          </div>
        </TabsContent>

        {report.reportStrategyBreakdown?.length ? (
          <TabsContent value="strategies" className="mt-0">
            <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    All 7 Optimization Strategies — Independent vs. Combined
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Shows standalone counterfactual impact vs. non-double-counted sequential contribution.
                  </p>
                </div>
                <span className="font-mono text-[11px] text-[var(--text-subtle)]">
                  Audit Matrix
                </span>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Strategy</TableHead>
                    <TableHead>Standalone Delta</TableHead>
                    <TableHead>Sequential Applied</TableHead>
                    <TableHead>Confidence</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.reportStrategyBreakdown.map((item) => (
                    <TableRow key={item.strategyId}>
                      <TableCell className="font-semibold text-[var(--text-primary)]">
                        {item.title}
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular-nums">
                        {formatCurrencyAmount(
                          item.independentSavingsUsd,
                          currency,
                          2,
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold tabular-nums text-[var(--success-text)]">
                        {formatCurrencyAmount(item.combinedSavingsUsd, currency, 2)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            item.confidence === "high"
                              ? "emerald"
                              : item.confidence === "medium"
                                ? "accent"
                                : "neutral"
                          }
                        >
                          {item.confidence}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-muted)]">
                        {item.assumptionNote}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        ) : null}
      </Tabs>
      </Reveal>

      {/* Workload Breakdown & Filterable Model Comparison Matrix */}
      <Reveal>
        <WorkloadBreakdownSection
          lines={report.lines}
          inputLines={report.inputLines}
          currency={currency}
        />
      </Reveal>

      {/* Expandable Assumptions, Provenance & Stage Waterfall */}
      <Reveal>
        <AssumptionsConfidencePanel report={report} />
      </Reveal>

      {/* Lead Capture (Private view only — never rendered on public /report/[id]) */}
      {mode === "private" ? (
        <Reveal>
          <LeadCaptureCard
            reportPublicId={report.publicId}
            savingsBand={report.savingsBand}
          />
        </Reveal>
      ) : null}
    </div>
  );
}
