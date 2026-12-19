import type { OptimizationReport } from "@/lib/schemas/report";
import type {
  RankingObjective,
  SupportedCurrency,
} from "@/lib/schemas/workload-constants";

export interface PublicReportProjection {
  readonly publicId: string;
  readonly reportTitle: string;
  readonly createdAt: string;
  readonly calculatedAt: string;
  readonly calculationVersion: string;
  readonly pricingSnapshotDate: string;
  readonly pricingSnapshotId?: string;
  readonly pricingVersion: string;
  readonly currency: SupportedCurrency;
  readonly fxRateUsed?: number;
  readonly fxSnapshotDate?: string;
  readonly fxDisclaimer?: string;
  readonly rankingObjective?: RankingObjective;
  readonly currentMonthlyUsd: number;
  readonly optimizedMonthlyUsd: number;
  readonly monthlySavingsUsd: number;
  readonly annualSavingsUsd: number;
  readonly savingsPercentage: number;
  readonly meterlineMonthlyUsd: number;
  readonly meterlineAdditionalMonthlySavingsUsd: number;
  readonly meterlineAnnualSavingsUsd: number;
  readonly costPerRequestUsd?: number;
  readonly costPerMillionTokensUsd?: number;
  readonly savingsBand: "high" | "standard" | "minimal";
  readonly leverBreakdown: OptimizationReport["leverBreakdown"];
  readonly stageCosts: OptimizationReport["stageCosts"];
  readonly reportStrategyBreakdown?: OptimizationReport["reportStrategyBreakdown"];
  readonly assumptions: OptimizationReport["assumptions"];
  readonly warnings: OptimizationReport["warnings"];
  readonly provenanceSummary?: OptimizationReport["provenanceSummary"];
  readonly inputLines?: OptimizationReport["inputLines"];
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
    reportTitle: report.reportTitle,
    createdAt: report.createdAt,
    calculatedAt: report.calculatedAt,
    calculationVersion: report.calculationVersion,
    pricingSnapshotDate: report.pricingSnapshotDate,
    pricingSnapshotId: report.pricingSnapshotId,
    pricingVersion: report.pricingVersion,
    currency: report.currency,
    fxRateUsed: report.fxRateUsed,
    fxSnapshotDate: report.fxSnapshotDate,
    fxDisclaimer: report.fxDisclaimer,
    rankingObjective: report.rankingObjective,
    currentMonthlyUsd: report.currentMonthlyUsd,
    optimizedMonthlyUsd: report.optimizedMonthlyUsd,
    monthlySavingsUsd: report.monthlySavingsUsd,
    annualSavingsUsd: report.annualSavingsUsd,
    savingsPercentage: report.savingsPercentage,
    meterlineMonthlyUsd: report.meterlineMonthlyUsd,
    meterlineAdditionalMonthlySavingsUsd:
      report.meterlineAdditionalMonthlySavingsUsd,
    meterlineAnnualSavingsUsd: report.meterlineAnnualSavingsUsd,
    costPerRequestUsd: report.costPerRequestUsd,
    costPerMillionTokensUsd: report.costPerMillionTokensUsd,
    savingsBand: report.savingsBand,
    leverBreakdown: report.leverBreakdown,
    stageCosts: report.stageCosts,
    reportStrategyBreakdown: report.reportStrategyBreakdown,
    assumptions: report.assumptions,
    warnings: report.warnings,
    provenanceSummary: report.provenanceSummary,
    inputLines: report.inputLines,
    lines: report.lines,
  };
}
