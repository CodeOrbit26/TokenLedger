import { MODEL_CATALOGUE, resolveCanonicalModelSlug } from "@/lib/catalog/models";
import {
  CURRENCY_VALUES,
  PROVIDER_VALUES,
  QUALITY_REQUIREMENT_VALUES,
  RANKING_OBJECTIVE_VALUES,
  REGION_VALUES,
  TASK_TYPE_VALUES,
  type InferenceRegion,
  type ProviderId,
  type QualityRequirement,
  type RankingObjective,
  type SupportedCurrency,
  type TaskType,
} from "@/lib/schemas/workload-constants";
import {
  createDefaultFieldProvenance,
  deriveInferredFields,
  WorkloadLineSchema,
  type WorkloadFieldProvenance,
  type WorkloadLineInput,
} from "@/lib/schemas/workload";

export interface WorkloadImportResult {
  readonly ok: boolean;
  readonly formatDetected:
    | "csv_generic"
    | "json_workloads"
    | "billing_openai"
    | "billing_anthropic"
    | "billing_aws_bedrock";
  readonly lines: readonly WorkloadLineInput[];
  readonly currency?: SupportedCurrency;
  readonly rankingObjective?: RankingObjective;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly rowsProcessed: number;
}

/**
 * RFC-4180 CSV parser supporting quoted commas, escaped quotes (""), and CRLF/LF newlines.
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const normalized = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function resolveImportedModelMatch(
  rawModel: string,
  rawProvider?: string | null,
): { provider: ProviderId; modelSlug: string; mappedViaAlias: boolean } | null {
  const candidate = rawModel.trim().toLowerCase();
  if (!candidate) return null;

  const canonical = resolveCanonicalModelSlug(candidate);
  const direct = MODEL_CATALOGUE.find(
    (m) =>
      m.modelSlug.toLowerCase() === canonical ||
      m.modelId.toLowerCase() === canonical ||
      m.officialModelName.toLowerCase() === candidate ||
      m.displayName.toLowerCase() === candidate,
  );
  if (direct) {
    return {
      provider: direct.providerId,
      modelSlug: direct.modelSlug,
      mappedViaAlias: direct.modelSlug !== candidate,
    };
  }

  // Match version-dated OpenAI/Anthropic/Bedrock API IDs cleanly without fabricating unknown models
  const prefixRules: Array<{
    prefix: string;
    modelSlug: string;
  }> = [
    { prefix: "gpt-4o-mini", modelSlug: "gpt-4o-mini" },
    { prefix: "gpt-4o", modelSlug: "gpt-4o" },
    { prefix: "gpt-4.1-mini", modelSlug: "gpt-4.1-mini" },
    { prefix: "gpt-4.1", modelSlug: "gpt-4.1" },
    { prefix: "gpt-6.3-astra", modelSlug: "gpt-6.3-astra" },
    { prefix: "gpt-6.2-sol", modelSlug: "gpt-6.2-sol" },
    { prefix: "gpt-6.1-terra", modelSlug: "gpt-6.1-terra" },
    { prefix: "gpt-6-luna", modelSlug: "gpt-6-luna" },
    { prefix: "claude-opus-5-5", modelSlug: "claude-opus-5-5" },
    { prefix: "claude-sonnet-5-5", modelSlug: "claude-sonnet-5-5" },
    { prefix: "claude-haiku-5-5", modelSlug: "claude-haiku-5-5" },
    { prefix: "gemini-4-carbon", modelSlug: "gemini-4-carbon" },
    { prefix: "gemini-4-hydrogen", modelSlug: "gemini-4-hydrogen" },
    { prefix: "gemini-3.1-flash-lite", modelSlug: "gemini-3.1-flash-lite" },
    { prefix: "amazon.nova-premier", modelSlug: "amazon-nova-premier" },
    { prefix: "amazon.nova-pro", modelSlug: "amazon-nova-pro" },
    { prefix: "amazon.nova-lite", modelSlug: "amazon-nova-lite" },
    { prefix: "amazon.nova-micro", modelSlug: "amazon-nova-micro" },
    { prefix: "meta.llama3-3-70b", modelSlug: "bedrock-llama-3.3-70b" },
    { prefix: "deepseek-chat", modelSlug: "deepseek-flash" },
    { prefix: "deepseek-reasoner", modelSlug: "deepseek-v4-pro" },
  ];

  for (const rule of prefixRules) {
    if (candidate.startsWith(rule.prefix)) {
      const m = MODEL_CATALOGUE.find((item) => item.modelSlug === rule.modelSlug);
      if (m) {
        return {
          provider: m.providerId,
          modelSlug: m.modelSlug,
          mappedViaAlias: true,
        };
      }
    }
  }

  if (rawProvider) {
    const providerClean = rawProvider.trim().toLowerCase();
    const providerHit = PROVIDER_VALUES.find((p) => p === providerClean);
    if (providerHit && candidate.includes("nova-pro")) {
      return {
        provider: "aws_bedrock",
        modelSlug: "amazon-nova-pro",
        mappedViaAlias: true,
      };
    }
  }

  return null;
}

function parseShareValue(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/%/g, "").trim();
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return raw.includes("%") || num > 1 ? Math.min(1, num / 100) : num;
}

function coerceTaskType(raw: string | undefined): {
  taskType: TaskType;
  estimated: boolean;
} {
  if (!raw) return { taskType: "chat", estimated: true };
  const norm = raw.trim().toLowerCase().replace(/[^a-z]+/g, "_");
  const exact = TASK_TYPE_VALUES.find((t) => t === norm);
  if (exact) return { taskType: exact, estimated: false };
  if (norm.includes("classif") || norm.includes("extract")) {
    return { taskType: "classification_extraction", estimated: false };
  }
  if (norm.includes("summar")) return { taskType: "summarisation", estimated: false };
  if (norm.includes("code")) return { taskType: "code_generation", estimated: false };
  if (norm.includes("rag") || norm.includes("qa")) return { taskType: "rag_qa", estimated: false };
  if (norm.includes("agent")) return { taskType: "agentic_multi_step", estimated: false };
  return { taskType: "chat", estimated: true };
}

function coerceQualityRequirement(raw: string | undefined): {
  qualityRequirement: QualityRequirement;
  estimated: boolean;
} {
  if (!raw) return { qualityRequirement: "good_enough", estimated: true };
  const norm = raw.trim().toLowerCase().replace(/[^a-z]+/g, "_");
  const exact = QUALITY_REQUIREMENT_VALUES.find((q) => q === norm);
  if (exact) return { qualityRequirement: exact, estimated: false };
  if (norm.includes("frontier")) {
    return { qualityRequirement: "must_stay_frontier", estimated: false };
  }
  if (norm.includes("cheap")) {
    return { qualityRequirement: "cheapest_that_works", estimated: false };
  }
  return { qualityRequirement: "good_enough", estimated: true };
}

function coerceRegion(raw: string | undefined): InferenceRegion | undefined {
  if (!raw) return undefined;
  const norm = raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
  if (norm === "us" || norm === "us_east_1") return "us";
  if (norm === "eu" || norm === "eu_west_1") return "eu";
  if (norm === "ap_south_1" || norm === "mumbai" || norm === "in") {
    return "ap_south_1";
  }
  return REGION_VALUES.find((r) => r === norm);
}

/**
 * Parses generic TokenLedger CSV workload tables cleanly with schema validation.
 */
export function parseGenericWorkloadCsv(csvText: string): WorkloadImportResult {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return {
      ok: false,
      formatDetected: "csv_generic",
      lines: [],
      errors: ["CSV must include a header row and at least one workload row."],
      warnings: [],
      rowsProcessed: 0,
    };
  }

  const headers = rows[0]!.map(normalizeHeader);
  const colIndex = (candidates: readonly string[]) =>
    candidates.map((c) => headers.indexOf(c)).find((i) => i >= 0) ?? -1;

  const idxLabel = colIndex(["label", "workload", "name", "workload_name"]);
  const idxProvider = colIndex(["provider", "provider_id"]);
  const idxModel = colIndex(["model", "modelslug", "model_slug", "model_id"]);
  const idxRequests = colIndex([
    "monthly_requests",
    "monthlyrequests",
    "requests",
    "requests_per_month",
  ]);
  const idxInput = colIndex([
    "avg_input_tokens",
    "avginputtokens",
    "input_tokens",
    "avg_input",
  ]);
  const idxOutput = colIndex([
    "avg_output_tokens",
    "avgoutputtokens",
    "output_tokens",
    "avg_output",
  ]);
  const idxTask = colIndex(["task_type", "tasktype", "category"]);
  const idxQuality = colIndex([
    "quality_requirement",
    "qualityrequirement",
    "quality",
  ]);
  const idxPrefix = colIndex([
    "repeated_prefix_share",
    "repeatedprefixshare",
    "cache_share",
    "prefix_share",
  ]);
  const idxBatch = colIndex([
    "batch_eligible_share",
    "batcheligibleshare",
    "batch_share",
  ]);
  const idxRegion = colIndex(["region", "inference_region"]);
  const idxLatency = colIndex(["latency_sla_ms", "latencyslams", "latency_ms"]);
  const idxOffPeak = colIndex(["off_peak_share", "offpeakshare"]);

  if (idxModel < 0 || idxRequests < 0 || idxInput < 0 || idxOutput < 0) {
    return {
      ok: false,
      formatDetected: "csv_generic",
      lines: [],
      errors: [
        "Missing required CSV headers. Required: model (or model_slug), monthly_requests, avg_input_tokens, avg_output_tokens.",
      ],
      warnings: [],
      rowsProcessed: 0,
    };
  }

  const lines: WorkloadLineInput[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r]!;
    const rawModel = row[idxModel] ?? "";
    const rawProvider = idxProvider >= 0 ? row[idxProvider] : null;
    const match = resolveImportedModelMatch(rawModel, rawProvider);

    if (!match) {
      errors.push(`Row ${r + 1}: unrecognized model "${rawModel}".`);
      continue;
    }

    const provenance: WorkloadFieldProvenance = createDefaultFieldProvenance("explicit");
    const taskRes = coerceTaskType(idxTask >= 0 ? row[idxTask] : undefined);
    if (taskRes.estimated) provenance.taskType = "estimated";

    const qualityRes = coerceQualityRequirement(
      idxQuality >= 0 ? row[idxQuality] : undefined,
    );
    if (qualityRes.estimated) provenance.qualityRequirement = "estimated";

    const prefixShare = parseShareValue(idxPrefix >= 0 ? row[idxPrefix] : undefined);
    if (prefixShare === undefined) provenance.repeatedPrefixShare = "estimated";

    const batchShare = parseShareValue(idxBatch >= 0 ? row[idxBatch] : undefined);
    if (batchShare === undefined) provenance.batchEligibleShare = "estimated";

    const label =
      (idxLabel >= 0 ? row[idxLabel] : "")?.trim() ||
      `Imported ${match.modelSlug} #${r}`;
    if (idxLabel < 0 || !row[idxLabel]?.trim()) {
      provenance.label = "estimated";
    }

    const latencyRaw = idxLatency >= 0 ? Number(row[idxLatency]) : NaN;
    const offPeakShare = parseShareValue(
      idxOffPeak >= 0 ? row[idxOffPeak] : undefined,
    );

    const parsed = WorkloadLineSchema.safeParse({
      label,
      provider: match.provider,
      modelSlug: match.modelSlug,
      monthlyRequests: Number(row[idxRequests]?.replace(/,/g, "")),
      avgInputTokens: Number(row[idxInput]?.replace(/,/g, "")),
      avgOutputTokens: Number(row[idxOutput]?.replace(/,/g, "")),
      taskType: taskRes.taskType,
      qualityRequirement: qualityRes.qualityRequirement,
      repeatedPrefixShare: prefixShare ?? 0,
      batchEligibleShare: batchShare ?? 0,
      region: coerceRegion(idxRegion >= 0 ? row[idxRegion] : undefined),
      latencySlaMs:
        Number.isFinite(latencyRaw) && latencyRaw > 0
          ? Math.round(latencyRaw)
          : undefined,
      offPeakShare,
      dataSource: "csv_upload",
      inferredFields: deriveInferredFields(provenance),
      fieldProvenance: provenance,
    });

    if (!parsed.success) {
      errors.push(
        `Row ${r + 1}: ${parsed.error.issues[0]?.message ?? "invalid workload fields"}`,
      );
      continue;
    }

    if (match.mappedViaAlias) {
      warnings.push(
        `Row ${r + 1}: mapped "${rawModel}" to canonical catalog model "${match.modelSlug}".`,
      );
    }

    lines.push(parsed.data);
  }

  return {
    ok: errors.length === 0 && lines.length > 0,
    formatDetected: "csv_generic",
    lines,
    errors,
    warnings,
    rowsProcessed: rows.length - 1,
  };
}

/**
 * Parses JSON workload exports (`{ lines: [...] }` or `[...]`) with Zod validation.
 */
export function parseWorkloadJson(jsonText: string): WorkloadImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      formatDetected: "json_workloads",
      lines: [],
      errors: ["Invalid JSON file syntax."],
      warnings: [],
      rowsProcessed: 0,
    };
  }

  const rawLines = Array.isArray(raw)
    ? raw
    : typeof raw === "object" &&
        raw !== null &&
        "lines" in raw &&
        Array.isArray((raw as { lines: unknown }).lines)
      ? (raw as { lines: unknown[] }).lines
      : null;

  if (!rawLines || rawLines.length === 0) {
    return {
      ok: false,
      formatDetected: "json_workloads",
      lines: [],
      errors: ['JSON must be an array of workloads or an object containing a non-empty "lines" array.'],
      warnings: [],
      rowsProcessed: 0,
    };
  }

  const rootObj =
    typeof raw === "object" && raw !== null && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const currency =
    typeof rootObj.currency === "string" &&
    CURRENCY_VALUES.includes(rootObj.currency as SupportedCurrency)
      ? (rootObj.currency as SupportedCurrency)
      : undefined;
  const rankingObjective =
    typeof rootObj.rankingObjective === "string" &&
    RANKING_OBJECTIVE_VALUES.includes(rootObj.rankingObjective as RankingObjective)
      ? (rootObj.rankingObjective as RankingObjective)
      : undefined;

  const lines: WorkloadLineInput[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  for (let i = 0; i < rawLines.length; i += 1) {
    const item = rawLines[i];
    if (!item || typeof item !== "object") {
      errors.push(`Item ${i + 1}: expected an object.`);
      continue;
    }

    const record = item as Record<string, unknown>;
    const rawModel = String(record.modelSlug ?? record.model ?? "");
    const rawProvider =
      typeof record.provider === "string" ? record.provider : null;
    const match = resolveImportedModelMatch(rawModel, rawProvider);
    if (!match) {
      errors.push(`Item ${i + 1}: unrecognized model "${rawModel}".`);
      continue;
    }

    const provenance = createDefaultFieldProvenance("explicit");
    const parsed = WorkloadLineSchema.safeParse({
      ...record,
      provider: match.provider,
      modelSlug: match.modelSlug,
      repeatedPrefixShare: record.repeatedPrefixShare ?? 0,
      batchEligibleShare: record.batchEligibleShare ?? 0,
      qualityRequirement: record.qualityRequirement ?? "good_enough",
      taskType: record.taskType ?? "chat",
      dataSource: "json_import",
      fieldProvenance: record.fieldProvenance ?? provenance,
    });

    if (!parsed.success) {
      errors.push(
        `Item ${i + 1}: ${parsed.error.issues[0]?.message ?? "invalid workload properties"}`,
      );
      continue;
    }

    if (match.mappedViaAlias) {
      warnings.push(
        `Item ${i + 1}: mapped "${rawModel}" to canonical catalog model "${match.modelSlug}".`,
      );
    }

    lines.push(parsed.data);
  }

  return {
    ok: errors.length === 0 && lines.length > 0,
    formatDetected: "json_workloads",
    lines,
    currency,
    rankingObjective,
    errors,
    warnings,
    rowsProcessed: rawLines.length,
  };
}

/**
 * Parses provider billing CSV exports from OpenAI, Anthropic, and AWS Bedrock CUR.
 * Never fabricates unseen metrics: clearly marks billing counters as "imported_billing"
 * and inferred parameters (like task type or missing request counts) as "estimated".
 */
export function parseBillingExportCsv(
  csvText: string,
  adapterHint: "auto" | "openai" | "anthropic" | "aws_bedrock" = "auto",
): WorkloadImportResult {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return {
      ok: false,
      formatDetected: "billing_openai",
      lines: [],
      errors: ["Billing CSV must include a header row and at least one usage row."],
      warnings: [],
      rowsProcessed: 0,
    };
  }

  const headers = rows[0]!.map(normalizeHeader);
  const colIndex = (candidates: readonly string[]) =>
    candidates.map((c) => headers.indexOf(c)).find((i) => i >= 0) ?? -1;

  const detected =
    adapterHint !== "auto"
      ? (`billing_${adapterHint}` as const)
      : headers.some((h) => h.includes("lineitem/productcode") || h.includes("lineitem/usagetype"))
        ? "billing_aws_bedrock"
        : headers.some((h) => h.includes("cache_read_input_tokens") || h.includes("cache_creation"))
          ? "billing_anthropic"
          : "billing_openai";

  const warnings: string[] = [];
  const errors: string[] = [];

  if (detected === "billing_aws_bedrock") {
    const idxProduct = colIndex(["lineitem/productcode", "productcode"]);
    const idxUsageType = colIndex(["lineitem/usagetype", "usagetype"]);
    const idxModel = colIndex([
      "product/model",
      "model",
      "lineitem/resourceid",
      "lineitem/lineitemdescription",
    ]);
    const idxUsageAmount = colIndex(["lineitem/usageamount", "usageamount"]);
    const idxPricingUnit = colIndex(["pricing/unit", "unit"]);

    if (idxUsageAmount < 0 || (idxUsageType < 0 && idxModel < 0)) {
      return {
        ok: false,
        formatDetected: "billing_aws_bedrock",
        lines: [],
        errors: [
          "AWS Bedrock CUR export missing expected columns (lineItem/UsageAmount and lineItem/UsageType or product/model).",
        ],
        warnings: [],
        rowsProcessed: 0,
      };
    }

    const byModel = new Map<
      string,
      { modelSlug: string; inputTokens: number; outputTokens: number }
    >();

    for (let r = 1; r < rows.length; r += 1) {
      const row = rows[r]!;
      const prod = idxProduct >= 0 ? (row[idxProduct] ?? "").toLowerCase() : "bedrock";
      if (prod && !prod.includes("bedrock")) continue;

      const rawUsageType = idxUsageType >= 0 ? (row[idxUsageType] ?? "") : "";
      const rawModelText =
        (idxModel >= 0 ? row[idxModel] : "") || rawUsageType;
      const match = resolveImportedModelMatch(rawModelText, "aws_bedrock");
      if (!match) {
        warnings.push(`Row ${r + 1}: skipped unmapped Bedrock entry "${rawModelText}".`);
        continue;
      }

      const rawAmount = Number((row[idxUsageAmount] ?? "0").replace(/,/g, ""));
      if (!Number.isFinite(rawAmount) || rawAmount <= 0) continue;

      const unit = (idxPricingUnit >= 0 ? row[idxPricingUnit] : "")?.toLowerCase() ?? "";
      const multiplier = unit.includes("1k") || unit.includes("thousand") ? 1000 : 1;
      const tokens = rawAmount * multiplier;

      const entry = byModel.get(match.modelSlug) ?? {
        modelSlug: match.modelSlug,
        inputTokens: 0,
        outputTokens: 0,
      };
      if (rawUsageType.toLowerCase().includes("output")) {
        entry.outputTokens += tokens;
      } else {
        entry.inputTokens += tokens;
      }
      byModel.set(match.modelSlug, entry);
    }

    const lines: WorkloadLineInput[] = [];
    for (const agg of byModel.values()) {
      const totalIn = Math.max(1000, Math.round(agg.inputTokens));
      // CUR does not expose individual request count natively; derive conservative 1,500 input tokens/req estimate and mark explicitly as estimated.
      const estimatedRequests = Math.max(1, Math.round(totalIn / 1500));
      const avgInput = Math.max(1, Math.round(totalIn / estimatedRequests));
      const avgOutput = Math.max(0, Math.round(agg.outputTokens / estimatedRequests));

      const provenance = createDefaultFieldProvenance("imported_billing");
      provenance.monthlyRequests = "estimated";
      provenance.avgInputTokens = "estimated";
      provenance.avgOutputTokens = "estimated";
      provenance.taskType = "estimated";
      provenance.qualityRequirement = "estimated";
      provenance.repeatedPrefixShare = "estimated";
      provenance.batchEligibleShare = "estimated";

      const parsed = WorkloadLineSchema.safeParse({
        label: `AWS Bedrock CUR — ${agg.modelSlug}`,
        provider: "aws_bedrock",
        modelSlug: agg.modelSlug,
        monthlyRequests: estimatedRequests,
        avgInputTokens: avgInput,
        avgOutputTokens: avgOutput,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0,
        batchEligibleShare: 0,
        dataSource: "billing_csv",
        inferredFields: deriveInferredFields(provenance),
        fieldProvenance: provenance,
      });

      if (parsed.success) lines.push(parsed.data);
    }

    warnings.push(
      "AWS Bedrock CUR exports token totals without request counts; monthlyRequests and per-request averages were proportionally estimated while preserving total token volume.",
    );

    return {
      ok: lines.length > 0,
      formatDetected: "billing_aws_bedrock",
      lines,
      errors:
        lines.length === 0
          ? ["No Amazon Bedrock token rows matched catalog models."]
          : [],
      warnings,
      rowsProcessed: rows.length - 1,
    };
  }

  // OpenAI or Anthropic billing usage export
  const idxModel = colIndex(["model", "model_name", "engine"]);
  const idxReqs = colIndex([
    "num_model_requests",
    "n_requests",
    "requests",
    "request_count",
  ]);
  const idxIn = colIndex([
    "input_tokens",
    "n_context_tokens_total",
    "uncached_input_tokens",
    "prompt_tokens",
  ]);
  const idxOut = colIndex([
    "output_tokens",
    "n_generated_tokens_total",
    "completion_tokens",
  ]);
  const idxCacheRead = colIndex([
    "cache_read_input_tokens",
    "input_cached_tokens",
    "cached_tokens",
  ]);
  const idxDate = colIndex(["date", "usage_date", "start_time", "timestamp"]);

  if (idxModel < 0 || idxIn < 0 || idxOut < 0) {
    return {
      ok: false,
      formatDetected: detected,
      lines: [],
      errors: [
        "Billing export missing model, input token, or output token columns.",
      ],
      warnings: [],
      rowsProcessed: 0,
    };
  }

  const dates = new Set<string>();
  const aggMap = new Map<
    string,
    {
      provider: ProviderId;
      modelSlug: string;
      requests: number;
      hasExplicitRequests: boolean;
      inputTokens: number;
      outputTokens: number;
      cachedTokens: number;
    }
  >();

  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r]!;
    if (idxDate >= 0 && row[idxDate]) {
      dates.add(row[idxDate]!.slice(0, 10));
    }

    const rawModel = row[idxModel] ?? "";
    const match = resolveImportedModelMatch(
      rawModel,
      detected === "billing_anthropic" ? "anthropic" : "openai",
    );
    if (!match) {
      errors.push(`Row ${r + 1}: unrecognized billing model "${rawModel}".`);
      continue;
    }

    const inputTok = Number((row[idxIn] ?? "0").replace(/,/g, "")) || 0;
    const outputTok = Number((row[idxOut] ?? "0").replace(/,/g, "")) || 0;
    const cachedTok =
      idxCacheRead >= 0
        ? Number((row[idxCacheRead] ?? "0").replace(/,/g, "")) || 0
        : 0;
    const reqs =
      idxReqs >= 0 ? Number((row[idxReqs] ?? "0").replace(/,/g, "")) || 0 : 0;

    const current = aggMap.get(match.modelSlug) ?? {
      provider: match.provider,
      modelSlug: match.modelSlug,
      requests: 0,
      hasExplicitRequests: idxReqs >= 0 && reqs > 0,
      inputTokens: 0,
      outputTokens: 0,
      cachedTokens: 0,
    };
    current.inputTokens += inputTok + cachedTok;
    current.outputTokens += outputTok;
    current.cachedTokens += cachedTok;
    current.requests += reqs;
    aggMap.set(match.modelSlug, current);
  }

  const daysObserved = dates.size;
  const annualizeFactor =
    daysObserved > 0 && daysObserved < 25 ? 30 / daysObserved : 1;
  if (annualizeFactor !== 1) {
    warnings.push(
      `Observed ${daysObserved} billing day(s); scaled volumes linearly by ${(annualizeFactor).toFixed(2)}x to project a 30-day month.`,
    );
  }

  const lines: WorkloadLineInput[] = [];
  for (const agg of aggMap.values()) {
    const monthlyInput = Math.max(1, Math.round(agg.inputTokens * annualizeFactor));
    const monthlyOutput = Math.round(agg.outputTokens * annualizeFactor);
    const monthlyReqs = agg.hasExplicitRequests
      ? Math.max(1, Math.round(agg.requests * annualizeFactor))
      : Math.max(1, Math.round(monthlyInput / 1200));

    const avgInputTokens = Math.max(1, Math.round(monthlyInput / monthlyReqs));
    const avgOutputTokens = Math.max(0, Math.round(monthlyOutput / monthlyReqs));
    const cachedShare =
      monthlyInput > 0
        ? Math.min(1, Number(((agg.cachedTokens * annualizeFactor) / monthlyInput).toFixed(3)))
        : 0;

    const provenance = createDefaultFieldProvenance("imported_billing");
    if (!agg.hasExplicitRequests) {
      provenance.monthlyRequests = "estimated";
      provenance.avgInputTokens = "estimated";
      provenance.avgOutputTokens = "estimated";
    }
    provenance.taskType = "estimated";
    provenance.qualityRequirement = "estimated";
    provenance.batchEligibleShare = "estimated";
    if (idxCacheRead < 0) provenance.repeatedPrefixShare = "estimated";

    const parsed = WorkloadLineSchema.safeParse({
      label: `Imported Billing — ${agg.modelSlug}`,
      provider: agg.provider,
      modelSlug: agg.modelSlug,
      monthlyRequests: monthlyReqs,
      avgInputTokens,
      avgOutputTokens,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: cachedShare,
      batchEligibleShare: 0,
      cachedInputTokensMonthly: Math.round(agg.cachedTokens * annualizeFactor),
      dataSource: "billing_csv",
      inferredFields: deriveInferredFields(provenance),
      fieldProvenance: provenance,
    });

    if (parsed.success) lines.push(parsed.data);
  }

  return {
    ok: lines.length > 0 && errors.length === 0,
    formatDetected: detected,
    lines,
    errors,
    warnings,
    rowsProcessed: rows.length - 1,
  };
}
