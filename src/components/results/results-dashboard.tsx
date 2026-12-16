"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { brandConfig } from "@/config/brand";
import type { PublicReportProjection } from "@/lib/reports/sanitize";
import type { OptimizationReport } from "@/lib/schemas/report";
import {
  PROVIDER_LABELS,
  TASK_TYPE_LABELS,
} from "@/lib/schemas/workload-constants";
import { formatUsd } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  LeverContributionChart,
  SpendComparisonChart,
  type LeverChartDatum,
  type SpendComparisonDatum,
} from "@/components/ui/charts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { LeadCaptureCard } from "@/components/results/lead-capture-card";

type ReportLike = OptimizationReport | PublicReportProjection;

export function ResultsDashboard({
  report,
  mode,
}: {
  report: ReportLike;
  mode: "private" | "public";
}) {
  const { pushToast } = useToast();
  const [copied, setCopied] = React.useState(false);

  const publicUrl = `${brandConfig.appUrl}/report/${report.publicId}`;

  async function copyShareLink() {
    const shareTarget =
      typeof window !== "undefined"
        ? `${window.location.origin}/report/${report.publicId}`
        : publicUrl;
    try {
      await navigator.clipboard.writeText(shareTarget);
      setCopied(true);
      pushToast({
        title: "Public report link copied",
        description: "Email and company identifiers are stripped from this URL.",
        variant: "success",
      });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      pushToast({
        title: "Copy failed",
        description: shareTarget,
        variant: "error",
      });
    }
  }

  const spendChartData: SpendComparisonDatum[] = [
    {
      stage: "Current",
      monthlyUsd: report.currentMonthlyUsd,
      fill: "#0b1526",
    },
    {
      stage: "Optimized",
      monthlyUsd: report.optimizedMonthlyUsd,
      fill: "#0d9488",
    },
    {
      stage: "With Meterline",
      monthlyUsd: report.meterlineMonthlyUsd,
      fill: "#059669",
    },
  ];

  const leverChartData: LeverChartDatum[] = [
    {
      name: "Model downgrade",
      savingsUsd: report.leverBreakdown.modelDowngradeUsd,
      fill: "#0b1526",
    },
    {
      name: "Prompt caching",
      savingsUsd: report.leverBreakdown.promptCachingUsd,
      fill: "#0d9488",
    },
    {
      name: "Batch API (24h)",
      savingsUsd: report.leverBreakdown.batchPricingUsd,
      fill: "#0f766e",
    },
    {
      name: "Complexity routing",
      savingsUsd: report.leverBreakdown.routingUsd,
      fill: "#059669",
    },
    {
      name: "Meterline (-20%)",
      savingsUsd: report.leverBreakdown.meterlineCommittedUsd,
      fill: "#334155",
    },
  ];

  const pctSaved =
    report.currentMonthlyUsd > 0
      ? Math.round((report.monthlySavingsUsd / report.currentMonthlyUsd) * 100)
      : 0;

  return (
    <div className="space-y-8">
      {/* Header Action Bar */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={mode === "public" ? "neutral" : "accent"}>
              {mode === "public"
                ? "Public Shareable Report (PII stripped)"
                : "Optimization Report"}
            </Badge>
            <span className="font-mono text-xs text-slate-500">
              ID: {report.publicId} · Pricing {report.pricingVersion}
            </span>
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.025em] text-[#0b1526]">
            {report.savingsBand === "minimal"
              ? "Your LLM workload is already lean"
              : `Potential savings: ${formatUsd(report.annualSavingsUsd)}/year`}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button type="button" variant="outline" onClick={copyShareLink}>
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Copied share URL
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy shareable link
              </>
            )}
          </Button>
          {mode === "private" ? (
            <Button asChild variant="secondary">
              <Link href={`/report/${report.publicId}`}>
                <Share2 className="h-4 w-4" aria-hidden="true" />
                View public URL
              </Link>
            </Button>
          ) : (
            <Button asChild variant="accent">
              <Link href="/analyze">
                Analyze your workload
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Headline Metrics */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Current Monthly Spend</CardDescription>
            <CardTitle className="font-mono text-3xl font-semibold tabular-nums">
              {formatUsd(report.currentMonthlyUsd, 2)}
              <span className="text-sm font-normal text-slate-500">/mo</span>
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="border-teal-200 bg-teal-50/40">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardDescription className="text-teal-900">
                Optimized Monthly Spend
              </CardDescription>
              {pctSaved > 0 ? (
                <Badge variant="emerald">-{pctSaved}%</Badge>
              ) : null}
            </div>
            <CardTitle className="font-mono text-3xl font-semibold tabular-nums text-teal-950">
              {formatUsd(report.optimizedMonthlyUsd, 2)}
              <span className="text-sm font-normal text-teal-700">/mo</span>
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="bg-[#0b1526] text-white border-[#0b1526]">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-300">
              Annual Core Savings
            </CardDescription>
            <CardTitle className="font-mono text-3xl font-semibold tabular-nums text-white">
              {formatUsd(report.annualSavingsUsd)}
              <span className="text-sm font-normal text-slate-300">/yr</span>
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Threshold Guidance: >= $1,000/mo Meterline vs < $50/mo Honest Guardrail */}
      {report.savingsBand === "high" ? (
        <Alert
          variant="success"
          title={`High-savings workload: capture ${formatUsd(report.meterlineAnnualSavingsUsd)}/yr total with ${brandConfig.ownerName}`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-emerald-950">
              Your workload clears $1,000/month in core optimizations. Layering{" "}
              <strong>{brandConfig.ownerName}</strong> committed API capacity
              (flat 20% off optimized list rates) lowers monthly spend further
              to{" "}
              <span className="font-mono font-semibold">
                {formatUsd(report.meterlineMonthlyUsd, 2)}/mo
              </span>
              , unlocking an extra{" "}
              <span className="font-mono font-semibold">
                {formatUsd(report.meterlineAdditionalMonthlySavingsUsd, 2)}/mo
              </span>
              .
            </p>
            {mode === "private" ? (
              <Button asChild variant="accent" size="sm" className="shrink-0">
                <a href="#save-report">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Book Meterline review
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
          Total optimization opportunity is under $50/month (
          {formatUsd(report.monthlySavingsUsd, 2)}/mo). Rather than overstating
          minor gains, we recommend keeping your current stack and signing up
          below for price-drop alerts if newer compact models undercut your
          current rate.
        </Alert>
      ) : null}

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Monthly Spend Comparison</CardTitle>
            <CardDescription>
              Baseline vs. self-serve optimization vs. Meterline committed
              capacity (-20%).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SpendComparisonChart data={spendChartData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Savings Contribution by Lever</CardTitle>
            <CardDescription>
              Ordered strictly: Downgrade → Caching → Batch → Routing →
              Meterline (zero double-counting).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LeverContributionChart data={leverChartData} />
          </CardContent>
        </Card>
      </div>

      {/* Per-Line Recommendations & Top 3 Options */}
      <div className="space-y-5">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#0b1526]">
          Line-by-line optimization plan
        </h2>

        {report.lines.map((line, index) => (
          <Card key={`${line.lineLabel}-${index}`}>
            <CardHeader className="border-b border-slate-100 pb-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>{line.lineLabel}</CardTitle>
                    <Badge variant="neutral">
                      {TASK_TYPE_LABELS[line.taskType]}
                    </Badge>
                    <Badge variant="accent">
                      Tier: {line.recommendedQualityTier}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600">
                    {line.oneSentenceReason}
                  </p>
                </div>

                <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-right shrink-0">
                  <div>
                    <p className="text-[11px] text-slate-500">
                      {line.currentModelName} → {line.recommendedModelName}
                    </p>
                    <p className="font-mono text-base font-semibold tabular-nums text-[#0b1526]">
                      {formatUsd(line.currentMonthlyUsd, 2)} →{" "}
                      <span className="text-emerald-700">
                        {formatUsd(line.postOptimizationMonthlyUsd, 2)}/mo
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              {line.routingNote ? (
                <p className="mt-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  <strong>Routing assumption:</strong> {line.routingNote}
                </p>
              ) : null}

              {line.warnings.length > 0 ? (
                <div className="mt-2 space-y-1 rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950">
                  {line.warnings.map((warning) => (
                    <p key={warning}>• {warning}</p>
                  ))}
                </div>
              ) : null}
            </CardHeader>

            <CardContent className="pt-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Top 3 qualifying model options
              </p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Model</TableHead>
                    <TableHead>Quality Tier</TableHead>
                    <TableHead>Projected Cost</TableHead>
                    <TableHead>Trade-off &amp; Benchmark Citation</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {line.topThreeOptions.map((option) => (
                    <TableRow key={option.modelSlug}>
                      <TableCell className="font-medium text-[#0b1526] whitespace-nowrap">
                        {option.displayName}
                        <span className="block text-xs font-normal text-slate-500">
                          {PROVIDER_LABELS[option.provider]}
                        </span>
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
                      <TableCell className="font-mono font-semibold tabular-nums whitespace-nowrap text-[#0b1526]">
                        {formatUsd(option.projectedMonthlyUsd, 2)}/mo
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        <p>{option.tradeoffNote}</p>
                        <a
                          href={option.benchmarkSourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 font-medium text-[#0d9488] hover:underline"
                        >
                          {option.benchmarkSourceName}
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Methodology Assumptions & Guardrails */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Engine Assumptions &amp; Stage Waterfall ({report.pricingVersion})
          </CardTitle>
          <CardDescription>
            Intermediate monthly spend after each sequential stage prevents
            overlapping discounts from double-counting.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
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

          <ul className="space-y-1.5 text-xs text-slate-600">
            {report.assumptions.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Lead Capture (Private view only — omitted from public /report/[id]) */}
      {mode === "private" ? (
        <LeadCaptureCard
          reportPublicId={report.publicId}
          savingsBand={report.savingsBand}
        />
      ) : null}
    </div>
  );
}
