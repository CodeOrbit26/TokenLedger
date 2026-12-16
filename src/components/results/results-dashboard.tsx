"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Edit3,
  Layers,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { brandConfig } from "@/config/brand";
import type { PublicReportProjection } from "@/lib/reports/sanitize";
import type { OptimizationReport } from "@/lib/schemas/report";
import { createDefaultFieldProvenance } from "@/lib/schemas/workload";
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
        fieldProvenance:
          line.fieldProvenance ?? createDefaultFieldProvenance("explicit"),
      }));

      try {
        window.localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({
            activeStep: "details",
            intakeMode: "manual",
            plainDescription: "",
            lines: mappedLines,
            activeProviderLineIndex: 0,
            expandedIds: mappedLines.map((l) => l.id),
            confirmedReview: false,
          }),
        );
      } catch {
        // Ignore storage failure and navigate cleanly.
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
        report?: { publicId: string };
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

      pushToast({
        title: "Report recalculated",
        description: `Applied latest catalog rates (${report.pricingVersion}).`,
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

  // Core incremental levers strictly separate from Meterline committed capacity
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
      name: "Model routing",
      savingsUsd: report.leverBreakdown.routingUsd,
      fill: "#059669",
    },
  ];

  const spendChartData: SpendComparisonDatum[] = [
    {
      stage: "Current Spend",
      monthlyUsd: report.currentMonthlyUsd,
      fill: "#0b1526",
    },
    {
      stage: "Core Optimized",
      monthlyUsd: report.optimizedMonthlyUsd,
      fill: "#0d9488",
    },
    {
      stage: "Meterline (-20%)",
      monthlyUsd: report.meterlineMonthlyUsd,
      fill: "#059669",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Main Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={mode === "public" ? "neutral" : "accent"}>
              {mode === "public"
                ? "Public Shareable Report (PII stripped)"
                : "Cost Optimization Report"}
            </Badge>
            <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {formattedDate}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              {report.lines.length}{" "}
              {report.lines.length === 1 ? "workload" : "workloads"}
            </span>
          </div>

          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-[#0b1526] sm:text-3xl">
            {report.reportTitle}
          </h1>
          <p className="mt-1 font-mono text-xs text-slate-500">
            Report ID: {report.publicId} · Pricing {report.pricingVersion}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={handleEditWorkload}>
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Edit workload
          </Button>

          {mode === "private" ? (
            <Button
              type="button"
              variant="outline"
              disabled={recalculating}
              onClick={handleRecalculate}
            >
              <RefreshCw
                className={`h-4 w-4 ${recalculating ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {recalculating ? "Recalculating..." : "Recalculate"}
            </Button>
          ) : null}

          <ShareReportDialog
            publicId={report.publicId}
            annualSavingsUsd={report.annualSavingsUsd}
            savingsPercentage={report.savingsPercentage}
          />

          {mode === "private" ? (
            <Button asChild variant="secondary">
              <Link href={`/report/${report.publicId}`}>View public URL</Link>
            </Button>
          ) : (
            <Button asChild variant="accent">
              <Link href="/analyze">
                Run your own audit
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Main Financial Summary — 5 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="p-4 sm:p-5">
            <CardDescription className="text-xs">
              Current Monthly Spend
            </CardDescription>
            <CardTitle className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0b1526]">
              {formatUsd(report.currentMonthlyUsd, 2)}
            </CardTitle>
            <p className="text-[11px] text-slate-500">Unoptimized baseline</p>
          </CardHeader>
        </Card>

        <Card className="border-teal-200 bg-teal-50/40">
          <CardHeader className="p-4 sm:p-5">
            <CardDescription className="text-xs text-teal-900">
              Optimized Monthly Spend
            </CardDescription>
            <CardTitle className="mt-1 font-mono text-2xl font-semibold tabular-nums text-teal-950">
              {formatUsd(report.optimizedMonthlyUsd, 2)}
            </CardTitle>
            <p className="text-[11px] text-teal-800">Core levers applied</p>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="p-4 sm:p-5">
            <CardDescription className="text-xs">
              Monthly Savings
            </CardDescription>
            <CardTitle className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
              {formatUsd(report.monthlySavingsUsd, 2)}
            </CardTitle>
            <p className="text-[11px] text-slate-500">Net monthly reduction</p>
          </CardHeader>
        </Card>

        <Card className="border-[#0b1526] bg-[#0b1526] text-white">
          <CardHeader className="p-4 sm:p-5">
            <CardDescription className="text-xs text-slate-300">
              Annual Savings
            </CardDescription>
            <CardTitle className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
              {formatUsd(report.annualSavingsUsd)}
            </CardTitle>
            <p className="text-[11px] text-slate-300">12-month projection</p>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="p-4 sm:p-5">
            <CardDescription className="text-xs">
              Savings Percentage
            </CardDescription>
            <CardTitle className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0d9488]">
              {report.savingsPercentage}%
            </CardTitle>
            <p className="text-[11px] text-slate-500">Share of current spend</p>
          </CardHeader>
        </Card>
      </div>

      {/* Savings Threshold Guidance */}
      {report.savingsBand === "high" ? (
        <Alert
          variant="success"
          title={`High-savings workload: capture ${formatUsd(report.meterlineAnnualSavingsUsd)}/yr total with ${brandConfig.ownerName}`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-emerald-950">
              Your workload clears $1,000/month in core optimizations. Layering{" "}
              <strong>{brandConfig.ownerName}</strong> committed API capacity
              (assumed flat 20% off optimized list rates) lowers monthly spend
              further to{" "}
              <span className="font-mono font-semibold">
                {formatUsd(report.meterlineMonthlyUsd, 2)}/mo
              </span>
              , unlocking an additional{" "}
              <span className="font-mono font-semibold">
                {formatUsd(report.meterlineAdditionalMonthlySavingsUsd, 2)}/mo
              </span>
              .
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
          Total optimization opportunity is under $50/month (
          {formatUsd(report.monthlySavingsUsd, 2)}/mo). Rather than overstating
          minor gains, we recommend keeping your current stack and subscribing
          below for price-drop alerts when model rates change.
        </Alert>
      ) : null}

      {report.savingsBand === "standard" ? (
        <Alert
          variant="info"
          title="Proportionate rollout path: self-serve levers first, committed capacity optional"
        >
          Implementing the model, caching, and batch changes below saves{" "}
          <span className="font-mono font-semibold text-[#0b1526]">
            {formatUsd(report.monthlySavingsUsd, 2)}/mo
          </span>{" "}
          immediately. If volume grows, {brandConfig.ownerName} committed
          capacity (assumed 20% discount) would save an extra{" "}
          <span className="font-mono font-semibold text-[#0b1526]">
            {formatUsd(report.meterlineAdditionalMonthlySavingsUsd, 2)}/mo
          </span>
          .
        </Alert>
      ) : null}

      {/* Charts: Core Incremental Levers vs Differentiated Committed-Capacity Scenario */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Incremental Savings by Optimization Lever</CardTitle>
              <Badge variant="neutral">Core levers</Badge>
            </div>
            <CardDescription>
              Actual non-overlapping dollar savings across Downgrade → Caching →
              Batch → Routing.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LeverContributionChart data={leverChartData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Spend &amp; Committed-Capacity Scenario</CardTitle>
              <Badge variant="accent">Includes Meterline (-20%)</Badge>
            </div>
            <CardDescription>
              Separates verified self-serve spend ({formatUsd(report.optimizedMonthlyUsd, 2)}/mo)
              from the assumed 20% {brandConfig.ownerName} committed tier (
              {formatUsd(report.meterlineMonthlyUsd, 2)}/mo).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SpendComparisonChart data={spendChartData} />
          </CardContent>
        </Card>
      </div>

      {/* Workload Breakdown Table & Expandable Top-3 Model Comparison */}
      <WorkloadBreakdownSection lines={report.lines} />

      {/* Expandable Assumptions, Confidence & Stage Waterfall */}
      <AssumptionsConfidencePanel report={report} />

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
