import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  assertPublicShareAccessible,
  getReportWithShareMetaByPublicId,
} from "@/lib/db/report-repository";
import { errorToResponse, ValidationError } from "@/lib/errors";
import { DEMO_REPORT_ID } from "@/lib/reports/sample-workloads";
import { toPublicReportProjection } from "@/lib/reports/sanitize";
import { sha256Hex } from "@/lib/security/crypto";

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const format = request.nextUrl.searchParams.get("format") ?? "json";
    if (format !== "json" && format !== "csv") {
      throw new ValidationError('Supported export formats are "json" or "csv".');
    }

    const { report: fullReport, shareMeta } =
      await getReportWithShareMetaByPublicId(id);

    if (id !== DEMO_REPORT_ID) {
      const user = await getAuthenticatedUser(request);
      const headerToken = request.headers.get("x-share-edit-token")?.trim();
      const userMatchesOwner =
        Boolean(user?.userId) && shareMeta.ownerUserId === user?.userId;
      const tokenMatchesOwner =
        Boolean(headerToken) &&
        Boolean(shareMeta.ownerTokenHash) &&
        sha256Hex(headerToken!) === shareMeta.ownerTokenHash;

      if (!userMatchesOwner && !tokenMatchesOwner) {
        assertPublicShareAccessible(shareMeta);
      }
    }

    const sanitized = toPublicReportProjection(fullReport);

    if (format === "json") {
      return new NextResponse(JSON.stringify(sanitized, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="tokenledger-${sanitized.publicId}.json"`,
        },
      });
    }

    const header = [
      "workload_label",
      "task_type",
      "current_provider",
      "current_model",
      "current_monthly_usd",
      "recommended_provider",
      "recommended_model",
      "recommended_tier",
      "optimized_monthly_usd",
      "monthly_savings_usd",
      "savings_pct",
      "cost_per_request_usd",
      "cost_per_1m_tokens_usd",
      "downgrade_usd",
      "token_reduction_usd",
      "caching_usd",
      "output_opt_usd",
      "batch_usd",
      "workload_dist_usd",
      "routing_usd",
      "meterline_20pct_usd",
    ];

    const rows = sanitized.lines.map((line) => [
      line.lineLabel,
      line.taskType,
      line.currentProvider,
      line.currentModelName,
      line.currentMonthlyUsd.toFixed(2),
      line.recommendedProvider,
      line.recommendedModelName,
      line.recommendedQualityTier,
      line.postOptimizationMonthlyUsd.toFixed(2),
      line.monthlySavingsUsd.toFixed(2),
      line.savingsPercentage.toFixed(1),
      (line.costPerRequestUsd ?? 0).toFixed(6),
      (line.costPerMillionTokensUsd ?? 0).toFixed(4),
      line.levers.modelDowngradeUsd.toFixed(2),
      (line.levers.tokenReductionUsd ?? 0).toFixed(2),
      line.levers.promptCachingUsd.toFixed(2),
      (line.levers.outputOptimizationUsd ?? 0).toFixed(2),
      line.levers.batchPricingUsd.toFixed(2),
      (line.levers.workloadDistributionUsd ?? 0).toFixed(2),
      line.levers.routingUsd.toFixed(2),
      line.meterlineMonthlyUsd.toFixed(2),
    ]);

    const csvContent = [
      header.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="tokenledger-${sanitized.publicId}.csv"`,
      },
    });
  } catch (error) {
    return errorToResponse(error);
  }
}
