import type { OptimizationReport } from "@/lib/schemas/report";

export interface PublicReportProjection {
  readonly publicId: string;
  readonly createdAt: string;
  readonly pricingSnapshotDate: string;
  readonly currency: "USD";
  readonly currentMonthlyUsd: number;
  readonly optimizedMonthlyUsd: number;
  readonly monthlySavingsUsd: number;
  readonly annualSavingsUsd: number;
  readonly meterlineMonthlyUsd: number;
  readonly meterlineAdditionalMonthlySavingsUsd: number;
  readonly meterlineAnnualSavingsUsd: number;
  readonly savingsBand: "high" | "standard" | "minimal";
  readonly leverBreakdown: OptimizationReport["leverBreakdown"];
  readonly lines: OptimizationReport["lines"];
}

/**
 * Projects a report strictly for public unauthenticated viewing (/report/[id]).
 * Explicitly strips internal storage flags, intake prompts, emails, and company names.
 */
export function toPublicReportProjection(
  report: OptimizationReport,
): PublicReportProjection {
  return {
    publicId: report.publicId,
    createdAt: report.createdAt,
    pricingSnapshotDate: report.pricingSnapshotDate,
    currency: report.currency,
    currentMonthlyUsd: report.currentMonthlyUsd,
    optimizedMonthlyUsd: report.optimizedMonthlyUsd,
    monthlySavingsUsd: report.monthlySavingsUsd,
    annualSavingsUsd: report.annualSavingsUsd,
    meterlineMonthlyUsd: report.meterlineMonthlyUsd,
    meterlineAdditionalMonthlySavingsUsd:
      report.meterlineAdditionalMonthlySavingsUsd,
    meterlineAnnualSavingsUsd: report.meterlineAnnualSavingsUsd,
    savingsBand: report.savingsBand,
    leverBreakdown: report.leverBreakdown,
    lines: report.lines,
  };
}
