import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { PRICING_VERSION } from "@/lib/catalog/pricing";
import { getSupabaseServerClient } from "@/lib/db/supabase-server";
import { generateOptimizationReport } from "@/lib/engine/optimization-engine";
import { NotFoundError } from "@/lib/errors";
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

interface LocalReportRecord {
  submission: WorkloadSubmissionInput;
  report: OptimizationReport;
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

export async function createAndPersistReport(
  submission: WorkloadSubmissionInput,
  ipHash: string,
): Promise<OptimizationReport> {
  const publicId = generatePublicId();
  const supabase = getSupabaseServerClient();

  if (supabase) {
    const report = generateOptimizationReport({
      publicId,
      submission,
      storageBackend: "supabase",
    });

    const workloadPublicId = `wrk_${crypto.randomBytes(6).toString("hex")}`;
    const { data: workloadRow, error: workloadError } = await supabase
      .from("workloads")
      .insert({
        public_id: workloadPublicId,
        intake_mode: submission.intakeMode,
        raw_prompt_text: submission.rawPromptText ?? null,
        ai_inferred_metadata: {
          lineCount: submission.lines.length,
        },
      })
      .select("id")
      .single();

    if (workloadError || !workloadRow) {
      throw new Error(
        `Failed to insert workload: ${workloadError?.message ?? "unknown"}`,
      );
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
      throw new Error(`Failed to insert workload lines: ${linesError.message}`);
    }

    const { data: reportRow, error: reportError } = await supabase
      .from("reports")
      .insert({
        public_id: report.publicId,
        workload_id: workloadRow.id,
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
      })
      .select("id")
      .single();

    if (reportError || !reportRow) {
      throw new Error(
        `Failed to insert report: ${reportError?.message ?? "unknown"}`,
      );
    }

    await supabase.from("report_events").insert({
      report_id: reportRow.id,
      event_type: "report_created",
      ip_hash: ipHash,
      estimated_cost_usd: 0,
      metadata: {
        intakeMode: submission.intakeMode,
        lineCount: submission.lines.length,
      },
    });

    return report;
  }

  const report = generateOptimizationReport({
    publicId,
    submission,
    storageBackend: "local_dev_fallback",
  });
  await writeLocalReport(publicId, { submission, report });
  await appendLocalNdjson(LOCAL_EVENTS_PATH, {
    eventType: "report_created",
    reportPublicId: publicId,
    ipHash,
    estimatedCostUsd: 0,
    metadata: { intakeMode: submission.intakeMode },
    createdAt: new Date().toISOString(),
  });

  return report;
}

export async function getReportByPublicId(
  publicId: string,
): Promise<OptimizationReport> {
  if (publicId === DEMO_REPORT_ID) {
    return generateOptimizationReport({
      publicId: DEMO_REPORT_ID,
      submission: DEMO_SUPPORT_SAAS_SUBMISSION,
      storageBackend: getSupabaseServerClient()
        ? "supabase"
        : "local_dev_fallback",
      createdAt: "2026-12-16T12:00:00.000Z",
    });
  }

  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("reports")
      .select(
        "public_id, created_at, pricing_snapshot_date, currency, current_monthly_usd, optimized_monthly_usd, annual_savings_usd, meterline_monthly_usd, meterline_annual_savings_usd, savings_band, lever_breakdown, line_recommendations, workloads!inner(intake_mode, workload_lines(line_order, label, provider, model_slug, monthly_requests, avg_input_tokens, avg_output_tokens, task_type, quality_requirement, repeated_prefix_share, batch_eligible_share, inferred_fields))",
      )
      .eq("public_id", publicId)
      .single();

    if (error || !data) {
      throw new NotFoundError(`Report "${publicId}" was not found.`);
    }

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
      intake_mode?: "manual" | "plain_english";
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
      lineList.length === 1
        ? `${lineList[0]!.lineLabel} Cost Audit`
        : `${lineList[0]?.lineLabel ?? "LLM Workload"} + ${Math.max(0, lineList.length - 1)} More`;

    return OptimizationReportSchema.parse({
      publicId: data.public_id,
      reportTitle,
      createdAt: data.created_at,
      calculatedAt: data.created_at,
      calculationVersion: "engine-v3.0",
      pricingSnapshotDate: String(data.pricing_snapshot_date).slice(0, 10),
      pricingVersion: PRICING_VERSION,
      currency: "USD",
      intakeMode: workloadMeta?.intake_mode ?? "manual",
      currentMonthlyUsd,
      optimizedMonthlyUsd,
      monthlySavingsUsd,
      annualSavingsUsd: Number(data.annual_savings_usd),
      savingsPercentage,
      meterlineMonthlyUsd,
      meterlineAdditionalMonthlySavingsUsd,
      meterlineAnnualSavingsUsd: Number(data.meterline_annual_savings_usd),
      savingsBand: data.savings_band,
      leverBreakdown: levers,
      stageCosts: {
        baselineUsd: currentMonthlyUsd,
        afterDowngradeUsd,
        afterCachingUsd,
        afterBatchUsd,
        afterRoutingUsd: optimizedMonthlyUsd,
        afterMeterlineUsd: meterlineMonthlyUsd,
      },
      assumptions: [
        "Levers execute sequentially without double-counting: Baseline → Downgrade → Caching → Batch → Routing → Meterline.",
      ],
      warnings: Array.from(
        new Set(lineList.flatMap((line) => line.warnings ?? [])),
      ),
      inputLines: mappedInputLines.length > 0 ? mappedInputLines : undefined,
      lines: lineList,
      storageBackend: "supabase",
    });
  }

  const entry = await readLocalReport(publicId);
  if (!entry) {
    throw new NotFoundError(`Report "${publicId}" was not found.`);
  }
  return entry.report;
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
