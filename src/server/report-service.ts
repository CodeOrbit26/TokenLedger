import {
  assertPublicShareAccessible,
  createAndPersistReport,
  getReportByPublicId,
  getReportWithShareMetaByPublicId,
  type PersistReportOptions,
} from "@/lib/db/report-repository";
import { ValidationError } from "@/lib/errors";
import { validateCatalogModelSlugs } from "@/lib/reports/sample-workloads";
import { toPublicReportProjection } from "@/lib/reports/sanitize";
import type { OptimizationReport } from "@/lib/schemas/report";
import {
  WorkloadSubmissionSchema,
  type WorkloadSubmissionInput,
} from "@/lib/schemas/workload";

export async function submitWorkloadAndCreateReport(
  rawInput: unknown,
  ipHash: string,
  options?: PersistReportOptions,
): Promise<OptimizationReport> {
  const parsed = WorkloadSubmissionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      "Workload payload failed schema validation.",
      parsed.error.flatten(),
    );
  }

  const submission: WorkloadSubmissionInput = parsed.data;
  const catalogErrors = validateCatalogModelSlugs(submission);
  if (catalogErrors.length > 0) {
    throw new ValidationError(catalogErrors[0] ?? "Invalid catalog model.", {
      catalogErrors,
    });
  }

  return createAndPersistReport(submission, ipHash, options);
}

export async function recalculateReportFromExisting(
  reportPublicId: string,
  ipHash: string,
  options?: PersistReportOptions,
): Promise<OptimizationReport> {
  const existing = await getReportByPublicId(reportPublicId);
  if (!existing.inputLines || existing.inputLines.length === 0) {
    throw new ValidationError(
      "This report snapshot does not contain editable input lines to recalculate.",
    );
  }

  return submitWorkloadAndCreateReport(
    {
      intakeMode: existing.intakeMode,
      currency: existing.currency,
      rankingObjective: existing.rankingObjective ?? "best_cost_quality",
      lines: existing.inputLines,
    },
    ipHash,
    options,
  );
}

export async function fetchResultsReport(
  publicId: string,
): Promise<OptimizationReport> {
  return getReportByPublicId(publicId);
}

export async function fetchPublicReport(publicId: string) {
  const { report, shareMeta } = await getReportWithShareMetaByPublicId(publicId);
  assertPublicShareAccessible(shareMeta);
  return toPublicReportProjection(report);
}
