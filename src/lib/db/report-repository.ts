import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { PRICING_SNAPSHOT_ID, PRICING_VERSION } from "@/lib/catalog/pricing";
import {
  getSupabaseServerClient,
  getSupabaseServerClientResult,
} from "@/lib/db/supabase-server";
import { generateOptimizationReport } from "@/lib/engine/optimization-engine";
import {
  ExternalServiceError,
  ForbiddenError,
  GoneError,
  NotFoundError,
} from "@/lib/errors";
import { logEvent } from "@/lib/logger";
import {
  DEMO_REPORT_ID,
  DEMO_SUPPORT_SAAS_SUBMISSION,
} from "@/lib/reports/sample-workloads";
import {
  OptimizationReportSchema,
  type OptimizationReport,
} from "@/lib/schemas/report";
import type { LeadCaptureInput } from "@/lib/schemas/lead";
import type { WorkloadSubmissionInput } from "@/lib/schemas/workload";
import { sha256Hex } from "@/lib/security/crypto";

export interface ReportShareMeta {
  readonly isPublic: boolean;
  readonly sharedAt: string | null;
  readonly expiresAt: string | null;
  readonly revokedAt: string | null;
  readonly ownerUserId: string | null;
  readonly ownerTokenHash: string | null;
}

interface LocalReportRecord {
  submission: WorkloadSubmissionInput;
  report: OptimizationReport;
  shareMeta?: ReportShareMeta;
}

const LOCAL_DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", ".local-data")
  : path.join(process.cwd(), ".local-data");
const LOCAL_REPORTS_DIR = path.join(LOCAL_DATA_DIR, "reports");
const LOCAL_LEADS_PATH = path.join(LOCAL_DATA_DIR, "leads.ndjson");
const LOCAL_EVENTS_PATH = path.join(LOCAL_DATA_DIR, "events.ndjson");

let writeChain: Promise<void> = Promise.resolve();

function withLocalWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const result = writeChain.then(task);
  writeChain = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

function generatePublicId(): string {
  return `rep_${crypto.randomBytes(6).toString("hex")}`;
}

function sanitizeLocalId(publicId: string): string {
  return publicId.replace(/[^a-zA-Z0-9_-]/g, "");
}

async function writeLocalReport(
  publicId: string,
  record: LocalReportRecord,
): Promise<void> {
  const safeId = sanitizeLocalId(publicId);
  await fs.mkdir(LOCAL_REPORTS_DIR, { recursive: true });
  const target = path.join(LOCAL_REPORTS_DIR, `${safeId}.json`);
  const tmp = `${target}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(record, null, 2), "utf8");
  await fs.rename(tmp, target);
}

async function readLocalReport(
  publicId: string,
): Promise<LocalReportRecord | null> {
  const safeId = sanitizeLocalId(publicId);
  if (!safeId) return null;
  try {
    const raw = await fs.readFile(
      path.join(LOCAL_REPORTS_DIR, `${safeId}.json`),
      "utf8",
    );
    return JSON.parse(raw) as LocalReportRecord;
  } catch {
    return null;
  }
}

async function appendLocalNdjson(
  filePath: string,
  entry: unknown,
): Promise<void> {
  await withLocalWriteLock(async () => {
    await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
    await fs.appendFile(filePath, `${JSON.stringify(entry)}\n`, "utf8");
  });
}

export interface PersistReportOptions {
  readonly ownerUserId?: string | null;
  readonly ownerTokenHash?: string | null;
  readonly isPublic?: boolean;
  readonly expiresInHours?: number | null;
}

export async function createAndPersistReport(
  submission: WorkloadSubmissionInput,
  ipHash: string,
  options?: PersistReportOptions,
): Promise<OptimizationReport> {
  const publicId = generatePublicId();
  const isPublic = options?.isPublic ?? true;
  const nowIso = new Date().toISOString();
  const sharedAt = isPublic ? nowIso : null;
  const expiresAt =
    options?.expiresInHours && options.expiresInHours > 0
      ? new Date(Date.now() + options.expiresInHours * 3600_000).toISOString()
      : null;

  const supabase = getSupabaseServerClient();

  if (supabase) {
    const report = generateOptimizationReport({
      publicId,
      submission,
      storageBackend: "supabase",
      createdAt: nowIso,
    });

    const workloadPublicId = `wrk_${crypto.randomBytes(6).toString("hex")}`;
    const { data: workloadRow, error: workloadError } = await supabase
      .from("workloads")
      .insert({
        public_id: workloadPublicId,
        owner_user_id: options?.ownerUserId ?? null,
        intake_mode: submission.intakeMode,
        raw_prompt_text: submission.rawPromptText ?? null,
        ai_inferred_metadata: {
          lineCount: submission.lines.length,
          currency: submission.currency ?? "USD",
          rankingObjective: submission.rankingObjective ?? "best_cost_quality",
        },
      })
      .select("id")
      .single();

    if (workloadError || !workloadRow) {
      logEvent("error", "report_db_insert_failed", {
        stage: "workloads",
        errorCode: workloadError?.code ?? null,
        errorMessage: workloadError?.message ?? "missing_row",
        hint: workloadError?.hint ?? null,
      });
      throw new ExternalServiceError("Failed to save workload to database.");
    }

    const { error: linesError } = await supabase.from("workload_lines").insert(
      submission.lines.map((line, index) => ({
        workload_id: workloadRow.id,
        line_order: index,
        label: line.label,
        provider: line.provider,
        model_slug: line.modelSlug,
        monthly_requests: line.monthlyRequests,
        avg_input_tokens: line.avgInputTokens,
        avg_output_tokens: line.avgOutputTokens,
        task_type: line.taskType,
        quality_requirement: line.qualityRequirement,
        repeated_prefix_share: line.repeatedPrefixShare,
        batch_eligible_share: line.batchEligibleShare,
        inferred_fields: line.inferredFields,
      })),
    );

    if (linesError) {
      logEvent("error", "report_db_insert_failed", {
        stage: "workload_lines",
        errorCode: linesError.code ?? null,
        errorMessage: linesError.message,
        hint: linesError.hint ?? null,
      });
      throw new ExternalServiceError(
        "Failed to save workload lines to database.",
      );
    }

    const { data: reportRow, error: reportError } = await supabase
      .from("reports")
      .insert({
        public_id: report.publicId,
        workload_id: workloadRow.id,
        owner_user_id: options?.ownerUserId ?? null,
        owner_token_hash: options?.ownerTokenHash ?? null,
        currency: report.currency,
        current_monthly_usd: report.currentMonthlyUsd,
        optimized_monthly_usd: report.optimizedMonthlyUsd,
        annual_savings_usd: report.annualSavingsUsd,
        meterline_monthly_usd: report.meterlineMonthlyUsd,
        meterline_annual_savings_usd: report.meterlineAnnualSavingsUsd,
        savings_band: report.savingsBand,
        lever_breakdown: report.leverBreakdown,
        line_recommendations: report.lines,
        pricing_snapshot_date: report.pricingSnapshotDate,
        pricing_snapshot_id: report.pricingSnapshotId ?? PRICING_SNAPSHOT_ID,
        calculation_version: report.calculationVersion,
        ranking_objective: report.rankingObjective ?? "best_cost_quality",
        fx_rate_used: report.fxRateUsed ?? 1.0,
        is_public: isPublic,
        shared_at: sharedAt,
        expires_at: expiresAt,
        revoked_at: null,
        report_metadata: {
          reportTitle: report.reportTitle,
          pricingVersion: report.pricingVersion,
          fxSnapshotDate: report.fxSnapshotDate,
          fxDisclaimer: report.fxDisclaimer,
          costPerRequestUsd: report.costPerRequestUsd,
          costPerMillionTokensUsd: report.costPerMillionTokensUsd,
          stageCosts: report.stageCosts,
          reportStrategyBreakdown: report.reportStrategyBreakdown,
          assumptions: report.assumptions,
          provenanceSummary: report.provenanceSummary,
        },
      })
      .select("id")
      .single();

    if (reportError || !reportRow) {
      logEvent("error", "report_db_insert_failed", {
        stage: "reports",
        errorCode: reportError?.code ?? null,
        errorMessage: reportError?.message ?? "missing_row",
        hint: reportError?.hint ?? null,
      });
      throw new ExternalServiceError("Failed to save report to database.");
    }

    await supabase.from("report_events").insert({
      report_id: reportRow.id,
      event_type: "report_created",
      ip_hash: ipHash,
      estimated_cost_usd: 0,
      metadata: {
        intakeMode: submission.intakeMode,
        lineCount: submission.lines.length,
        pricingVersion: report.pricingVersion,
      },
    });

    return report;
  }

  const report = generateOptimizationReport({
    publicId,
    submission,
    storageBackend: "local_dev_fallback",
    createdAt: nowIso,
  });

  await writeLocalReport(publicId, {
    submission,
    report,
    shareMeta: {
      isPublic,
      sharedAt,
      expiresAt,
      revokedAt: null,
      ownerUserId: options?.ownerUserId ?? null,
      ownerTokenHash: options?.ownerTokenHash ?? null,
    },
  });
  await appendLocalNdjson(LOCAL_EVENTS_PATH, {
    eventType: "report_created",
    reportPublicId: publicId,
    ipHash,
    estimatedCostUsd: 0,
    metadata: { intakeMode: submission.intakeMode },
    createdAt: nowIso,
  });

  return report;
}

export async function getReportWithShareMetaByPublicId(publicId: string): Promise<{
  report: OptimizationReport;
  shareMeta: ReportShareMeta;
}> {
  if (publicId === DEMO_REPORT_ID) {
    const { client: supabase } = getSupabaseServerClientResult();
    return {
      report: generateOptimizationReport({
        publicId: DEMO_REPORT_ID,
        submission: DEMO_SUPPORT_SAAS_SUBMISSION,
        storageBackend: supabase ? "supabase" : "local_dev_fallback",
        createdAt: "2026-12-16T12:00:00.000Z",
      }),
      shareMeta: {
        isPublic: true,
        sharedAt: "2026-12-16T12:00:00.000Z",
        expiresAt: null,
        revokedAt: null,
        ownerUserId: null,
        ownerTokenHash: null,
      },
    };
  }

  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("reports")
      .select(
        "public_id, created_at, pricing_snapshot_date, pricing_snapshot_id, calculation_version, ranking_objective, fx_rate_used, report_metadata, is_public, shared_at, expires_at, revoked_at, owner_user_id, owner_token_hash, currency, current_monthly_usd, optimized_monthly_usd, annual_savings_usd, meterline_monthly_usd, meterline_annual_savings_usd, savings_band, lever_breakdown, line_recommendations, workloads!inner(intake_mode, workload_lines(line_order, label, provider, model_slug, monthly_requests, avg_input_tokens, avg_output_tokens, task_type, quality_requirement, repeated_prefix_share, batch_eligible_share, inferred_fields))",
      )
      .eq("public_id", publicId)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        throw new NotFoundError(`Report "${publicId}" was not found.`);
      }
      logEvent("error", "report_db_fetch_failed", {
        operation: "get_report_with_share_meta",
        publicId,
        errorCode: error.code ?? null,
        errorMessage: error.message,
        hint: error.hint ?? null,
      });
      throw new ExternalServiceError(
        "Unable to retrieve report from database.",
      );
    }
    if (!data) {
      throw new NotFoundError(`Report "${publicId}" was not found.`);
    }

    const meta = (data.report_metadata ?? {}) as {
      reportTitle?: string;
      pricingVersion?: string;
      fxSnapshotDate?: string;
      fxDisclaimer?: string;
      costPerRequestUsd?: number;
      costPerMillionTokensUsd?: number;
      stageCosts?: OptimizationReport["stageCosts"];
      reportStrategyBreakdown?: OptimizationReport["reportStrategyBreakdown"];
      assumptions?: string[];
      provenanceSummary?: OptimizationReport["provenanceSummary"];
    };

    const currentMonthlyUsd = Number(data.current_monthly_usd);
    const optimizedMonthlyUsd = Number(data.optimized_monthly_usd);
    const meterlineMonthlyUsd = Number(data.meterline_monthly_usd);
    const monthlySavingsUsd = Math.max(
      0,
      Math.round((currentMonthlyUsd - optimizedMonthlyUsd) * 100) / 100,
    );
    const meterlineAdditionalMonthlySavingsUsd = Math.max(
      0,
      Math.round((optimizedMonthlyUsd - meterlineMonthlyUsd) * 100) / 100,
    );

    const workloadMeta = data.workloads as unknown as {
      intake_mode?: OptimizationReport["intakeMode"];
      workload_lines?: Array<{
        line_order: number;
        label: string;
        provider: string;
        model_slug: string;
        monthly_requests: number;
        avg_input_tokens: number;
        avg_output_tokens: number;
        task_type: string;
        quality_requirement: string;
        repeated_prefix_share: number;
        batch_eligible_share: number;
        inferred_fields: string[] | null;
      }>;
    };

    const mappedInputLines = (workloadMeta?.workload_lines ?? [])
      .slice()
      .sort((a, b) => a.line_order - b.line_order)
      .map((wl) => ({
        label: wl.label,
        provider: wl.provider,
        modelSlug: wl.model_slug,
        monthlyRequests: Number(wl.monthly_requests),
        avgInputTokens: Number(wl.avg_input_tokens),
        avgOutputTokens: Number(wl.avg_output_tokens),
        taskType: wl.task_type,
        qualityRequirement: wl.quality_requirement,
        repeatedPrefixShare: Number(wl.repeated_prefix_share),
        batchEligibleShare: Number(wl.batch_eligible_share),
        inferredFields: Array.isArray(wl.inferred_fields)
          ? wl.inferred_fields
          : [],
      }));

    const levers = data.lever_breakdown as OptimizationReport["leverBreakdown"];
    const lineList = data.line_recommendations as OptimizationReport["lines"];
    const afterDowngradeUsd = Math.max(
      0,
      Math.round((currentMonthlyUsd - levers.modelDowngradeUsd) * 100) / 100,
    );
    const afterCachingUsd = Math.max(
      0,
      Math.round((afterDowngradeUsd - levers.promptCachingUsd) * 100) / 100,
    );
    const afterBatchUsd = Math.max(
      0,
      Math.round((afterCachingUsd - levers.batchPricingUsd) * 100) / 100,
    );
    const savingsPercentage =
      currentMonthlyUsd > 0
        ? Math.min(
            100,
            Math.max(
              0,
              Math.round((monthlySavingsUsd / currentMonthlyUsd) * 1000) / 10,
            ),
          )
        : 0;
    const reportTitle =
      meta.reportTitle ??
      (lineList.length === 1
        ? `${lineList[0]!.lineLabel} Cost Audit`
        : `${lineList[0]?.lineLabel ?? "LLM Workload"} + ${Math.max(0, lineList.length - 1)} More`);

    const parsedReport = OptimizationReportSchema.parse({
      publicId: data.public_id,
      reportTitle,
      createdAt: data.created_at,
      calculatedAt: data.created_at,
      calculationVersion: data.calculation_version ?? "engine-v4.0",
      pricingSnapshotDate: String(data.pricing_snapshot_date).slice(0, 10),
      pricingSnapshotId: data.pricing_snapshot_id ?? PRICING_SNAPSHOT_ID,
      pricingVersion: meta.pricingVersion ?? PRICING_VERSION,
      currency: data.currency ?? "USD",
      fxRateUsed: Number(data.fx_rate_used ?? 1.0),
      fxSnapshotDate: meta.fxSnapshotDate,
      fxDisclaimer: meta.fxDisclaimer,
      rankingObjective: data.ranking_objective ?? "best_cost_quality",
      intakeMode: workloadMeta?.intake_mode ?? "manual",
      currentMonthlyUsd,
      optimizedMonthlyUsd,
      monthlySavingsUsd,
      annualSavingsUsd: Number(data.annual_savings_usd),
      savingsPercentage,
      meterlineMonthlyUsd,
      meterlineAdditionalMonthlySavingsUsd,
      meterlineAnnualSavingsUsd: Number(data.meterline_annual_savings_usd),
      costPerRequestUsd: meta.costPerRequestUsd,
      costPerMillionTokensUsd: meta.costPerMillionTokensUsd,
      savingsBand: data.savings_band,
      leverBreakdown: levers,
      stageCosts: meta.stageCosts ?? {
        baselineUsd: currentMonthlyUsd,
        afterDowngradeUsd,
        afterCachingUsd,
        afterBatchUsd,
        afterRoutingUsd: optimizedMonthlyUsd,
        afterMeterlineUsd: meterlineMonthlyUsd,
      },
      reportStrategyBreakdown: meta.reportStrategyBreakdown,
      assumptions: meta.assumptions ?? [
        "Levers execute sequentially without double-counting: Baseline → Downgrade → Caching → Batch → Distribution → Routing → Meterline.",
      ],
      warnings: Array.from(
        new Set(lineList.flatMap((line) => line.warnings ?? [])),
      ),
      provenanceSummary: meta.provenanceSummary,
      inputLines: mappedInputLines.length > 0 ? mappedInputLines : undefined,
      lines: lineList,
      storageBackend: "supabase",
    });

    return {
      report: parsedReport,
      shareMeta: {
        isPublic: data.is_public ?? true,
        sharedAt: data.shared_at ?? null,
        expiresAt: data.expires_at ?? null,
        revokedAt: data.revoked_at ?? null,
        ownerUserId: data.owner_user_id ?? null,
        ownerTokenHash: data.owner_token_hash ?? null,
      },
    };
  }

  const entry = await readLocalReport(publicId);
  if (!entry) {
    throw new NotFoundError(`Report "${publicId}" was not found.`);
  }
  return {
    report: entry.report,
    shareMeta: entry.shareMeta ?? {
      isPublic: true,
      sharedAt: entry.report.createdAt,
      expiresAt: null,
      revokedAt: null,
      ownerUserId: null,
      ownerTokenHash: null,
    },
  };
}

export async function getReportByPublicId(
  publicId: string,
): Promise<OptimizationReport> {
  const { report } = await getReportWithShareMetaByPublicId(publicId);
  return report;
}

export function assertPublicShareAccessible(meta: ReportShareMeta): void {
  if (meta.revokedAt) {
    throw new GoneError("This shared report link has been revoked by its owner.");
  }
  if (!meta.isPublic) {
    throw new ForbiddenError(
      "This report is private. Enable public sharing on the results page to generate a shareable link.",
    );
  }
  if (meta.expiresAt && new Date(meta.expiresAt).getTime() <= Date.now()) {
    throw new GoneError("This shared report link has expired.");
  }
}

export async function updateReportShareState(params: {
  publicId: string;
  isPublic: boolean;
  expiresInHours?: number | null;
  revokeNow?: boolean;
  actorUserId?: string | null;
  ownerEditToken?: string | null;
}): Promise<ReportShareMeta> {
  if (params.publicId === DEMO_REPORT_ID) {
    throw new ForbiddenError(
      "The public sample analysis cannot be modified or revoked.",
    );
  }

  const existing = await getReportWithShareMetaByPublicId(params.publicId);
  const { shareMeta } = existing;

  // Authorize when an owner user or owner token is anchored on the report
  if (shareMeta.ownerUserId || shareMeta.ownerTokenHash) {
    const userMatch =
      Boolean(params.actorUserId) &&
      shareMeta.ownerUserId === params.actorUserId;
    const tokenMatch =
      Boolean(params.ownerEditToken) &&
      Boolean(shareMeta.ownerTokenHash) &&
      sha256Hex(params.ownerEditToken!) === shareMeta.ownerTokenHash;

    if (!userMatch && !tokenMatch) {
      throw new ForbiddenError(
        "Missing valid report owner session or edit token to alter sharing status.",
      );
    }
  }

  const nowIso = new Date().toISOString();
  const nextMeta: ReportShareMeta = {
    isPublic: params.revokeNow ? false : params.isPublic,
    sharedAt:
      params.revokeNow || !params.isPublic
        ? shareMeta.sharedAt
        : (shareMeta.sharedAt ?? nowIso),
    expiresAt: params.revokeNow
      ? null
      : params.expiresInHours && params.expiresInHours > 0
        ? new Date(Date.now() + params.expiresInHours * 3600_000).toISOString()
        : null,
    revokedAt: params.revokeNow ? nowIso : null,
    ownerUserId: shareMeta.ownerUserId,
    ownerTokenHash: shareMeta.ownerTokenHash,
  };

  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { error } = await supabase
      .from("reports")
      .update({
        is_public: nextMeta.isPublic,
        shared_at: nextMeta.sharedAt,
        expires_at: nextMeta.expiresAt,
        revoked_at: nextMeta.revokedAt,
      })
      .eq("public_id", params.publicId);

    if (error) {
      throw new Error(`Failed to update report share status: ${error.message}`);
    }
    return nextMeta;
  }

  const localEntry = await readLocalReport(params.publicId);
  if (!localEntry) {
    throw new NotFoundError(`Report "${params.publicId}" was not found.`);
  }
  await writeLocalReport(params.publicId, {
    ...localEntry,
    shareMeta: nextMeta,
  });
  return nextMeta;
}

export async function findExistingLeadForReport(
  reportPublicId: string,
  normalizedEmail: string,
): Promise<{ leadId: string } | null> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data: reportRow } = await supabase
      .from("reports")
      .select("id")
      .eq("public_id", reportPublicId)
      .single();

    if (!reportRow) return null;

    const { data: existing } = await supabase
      .from("leads")
      .select("id")
      .eq("report_id", reportRow.id)
      .ilike("email", normalizedEmail)
      .limit(1)
      .maybeSingle();

    return existing ? { leadId: String(existing.id) } : null;
  }

  try {
    const raw = await fs.readFile(LOCAL_LEADS_PATH, "utf8");
    const lines = raw.trim().split("\n").filter(Boolean);
    for (const row of lines) {
      const parsed = JSON.parse(row) as {
        id?: string;
        reportPublicId?: string;
        email?: string;
      };
      if (
        parsed.reportPublicId === reportPublicId &&
        parsed.email?.toLowerCase() === normalizedEmail.toLowerCase() &&
        parsed.id
      ) {
        return { leadId: parsed.id };
      }
    }
  } catch {
    return null;
  }
  return null;
}

export async function persistLeadRecord(params: {
  input: LeadCaptureInput;
  resendMessageId: string | null;
  ipHash: string;
}): Promise<{ leadId: string }> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    let { data: reportRow } = await supabase
      .from("reports")
      .select("id")
      .eq("public_id", params.input.reportPublicId)
      .single();

    if (!reportRow && params.input.reportPublicId === DEMO_REPORT_ID) {
      const demoReport = generateOptimizationReport({
        publicId: DEMO_REPORT_ID,
        submission: DEMO_SUPPORT_SAAS_SUBMISSION,
        storageBackend: "supabase",
      });
      const { data: wrk } = await supabase
        .from("workloads")
        .insert({
          public_id: `wrk_demo_${crypto.randomBytes(3).toString("hex")}`,
          intake_mode: "manual",
          raw_prompt_text: null,
          ai_inferred_metadata: { demo: true },
        })
        .select("id")
        .single();
      if (wrk) {
        const { data: rep } = await supabase
          .from("reports")
          .insert({
            public_id: DEMO_REPORT_ID,
            workload_id: wrk.id,
            currency: demoReport.currency,
            current_monthly_usd: demoReport.currentMonthlyUsd,
            optimized_monthly_usd: demoReport.optimizedMonthlyUsd,
            annual_savings_usd: demoReport.annualSavingsUsd,
            meterline_monthly_usd: demoReport.meterlineMonthlyUsd,
            meterline_annual_savings_usd: demoReport.meterlineAnnualSavingsUsd,
            savings_band: demoReport.savingsBand,
            lever_breakdown: demoReport.leverBreakdown,
            line_recommendations: demoReport.lines,
            pricing_snapshot_date: demoReport.pricingSnapshotDate,
          })
          .select("id")
          .single();
        reportRow = rep;
      }
    }

    if (!reportRow) {
      throw new NotFoundError(
        `Cannot attach lead: report "${params.input.reportPublicId}" does not exist.`,
      );
    }

    const { data: leadRow, error: insertError } = await supabase
      .from("leads")
      .insert({
        report_id: reportRow.id,
        email: params.input.email,
        company_name: params.input.companyName || null,
        role: params.input.role || null,
        monthly_spend_band: params.input.monthlySpendBand ?? null,
        alert_opt_in: params.input.alertOptIn,
        consultation_requested: params.input.consultationRequested,
        email_sent_at: params.resendMessageId ? new Date().toISOString() : null,
        resend_message_id: params.resendMessageId,
      })
      .select("id")
      .single();

    if (insertError || !leadRow) {
      throw new Error(
        `Failed to save lead: ${insertError?.message ?? "unknown"}`,
      );
    }

    await supabase.from("report_events").insert({
      report_id: reportRow.id,
      event_type: "lead_captured",
      ip_hash: params.ipHash,
      estimated_cost_usd: 0,
      metadata: {
        alertOptIn: params.input.alertOptIn,
        consultationRequested: params.input.consultationRequested,
      },
    });

    return { leadId: String(leadRow.id) };
  }

  const leadId = `lead_${crypto.randomBytes(5).toString("hex")}`;
  await appendLocalNdjson(LOCAL_LEADS_PATH, {
    ...params.input,
    id: leadId,
    createdAt: new Date().toISOString(),
    resendMessageId: params.resendMessageId,
  });
  await appendLocalNdjson(LOCAL_EVENTS_PATH, {
    eventType: "lead_captured",
    reportPublicId: params.input.reportPublicId,
    ipHash: params.ipHash,
    estimatedCostUsd: 0,
    metadata: {
      alertOptIn: params.input.alertOptIn,
      consultationRequested: params.input.consultationRequested,
    },
    createdAt: new Date().toISOString(),
  });

  return { leadId };
}

export async function recordAiIntakeEvent(params: {
  eventType: "ai_intake_parse" | "ai_intake_fallback";
  ipHash: string;
  estimatedCostUsd: number;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    await supabase.from("report_events").insert({
      report_id: null,
      event_type: params.eventType,
      ip_hash: params.ipHash,
      estimated_cost_usd: params.estimatedCostUsd,
      metadata: params.metadata ?? {},
    });
    return;
  }

  await appendLocalNdjson(LOCAL_EVENTS_PATH, {
    eventType: params.eventType,
    reportPublicId: null,
    ipHash: params.ipHash,
    estimatedCostUsd: params.estimatedCostUsd,
    metadata: params.metadata ?? {},
    createdAt: new Date().toISOString(),
  });
}
