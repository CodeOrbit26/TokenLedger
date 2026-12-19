import { resolveCanonicalModelSlug, MODEL_CATALOGUE } from "@/lib/catalog/models";
import { PRICING_PROVIDERS } from "@/lib/catalog/providers";
import type { ProviderId } from "@/lib/schemas/workload-constants";
import {
  createDefaultFieldProvenance,
  deriveInferredFields,
  WorkloadLineSchema,
  type WorkloadLineInput,
} from "@/lib/schemas/workload";

export interface ProviderUsageSyncResult {
  readonly ok: boolean;
  readonly provider: ProviderId;
  readonly lines: readonly WorkloadLineInput[];
  readonly warnings: readonly string[];
  readonly reason?:
    | "UNSUPPORTED_USAGE_API"
    | "UNAUTHORIZED"
    | "NO_USAGE_DATA"
    | "UPSTREAM_ERROR";
  readonly message: string;
}

export function getProviderUsageCapability(provider: ProviderId) {
  return PRICING_PROVIDERS.find((p) => p.id === provider);
}

/**
 * Queries authenticated read-only organization usage APIs where providers officially
 * expose self-serve read endpoints (OpenAI Usage API, Anthropic Usage Report API).
 * Never caches, logs, or echoes raw API credentials, and never fabricates empty metrics.
 */
export async function syncProviderUsageReadOnly(params: {
  provider: ProviderId;
  apiKey: string;
  days?: number;
  fetchImpl?: typeof fetch;
}): Promise<ProviderUsageSyncResult> {
  const { provider, apiKey, days = 30, fetchImpl = fetch } = params;
  const capability = getProviderUsageCapability(provider);

  if (!capability || capability.usageApiSupport !== "api_supported") {
    return {
      ok: false,
      provider,
      lines: [],
      warnings: [],
      reason: "UNSUPPORTED_USAGE_API",
      message: `${capability?.displayName ?? provider} does not expose a standardized self-serve usage API here. Export billing CSV from ${capability?.usageApiDocsUrl ?? "the provider console"} and upload via Billing Export import.`,
    };
  }

  const trimmedKey = apiKey.trim();
  if (!trimmedKey || trimmedKey.length < 12) {
    return {
      ok: false,
      provider,
      lines: [],
      warnings: [],
      reason: "UNAUTHORIZED",
      message: "Provide a valid read-only organization/usage API key.",
    };
  }

  const end = new Date();
  const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);

  if (provider === "openai") {
    const startUnix = Math.floor(start.getTime() / 1000);
    const url = `https://api.openai.com/v1/organization/usage/completions?start_time=${startUnix}&bucket_width=1d&group_by[]=model`;

    let response: Response;
    try {
      response = await fetchImpl(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${trimmedKey}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      return {
        ok: false,
        provider,
        lines: [],
        warnings: [],
        reason: "UPSTREAM_ERROR",
        message:
          err instanceof Error
            ? `Failed to connect to OpenAI Usage API: ${err.message}`
            : "Network error contacting OpenAI Usage API.",
      };
    }

    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        provider,
        lines: [],
        warnings: [],
        reason: "UNAUTHORIZED",
        message:
          "OpenAI rejected the credential or lacked read-only Organization Usage permissions (api.usage.read).",
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        provider,
        lines: [],
        warnings: [],
        reason: "UPSTREAM_ERROR",
        message: `OpenAI Usage API returned HTTP ${response.status}.`,
      };
    }

    const payload = (await response.json()) as {
      data?: Array<{
        results?: Array<{
          model?: string | null;
          input_tokens?: number;
          output_tokens?: number;
          input_cached_tokens?: number;
          num_model_requests?: number;
        }>;
      }>;
    };

    const grouped = new Map<
      string,
      {
        inputTokens: number;
        outputTokens: number;
        cachedTokens: number;
        requests: number;
      }
    >();

    for (const bucket of payload.data ?? []) {
      for (const item of bucket.results ?? []) {
        if (!item.model) continue;
        const curr = grouped.get(item.model) ?? {
          inputTokens: 0,
          outputTokens: 0,
          cachedTokens: 0,
          requests: 0,
        };
        curr.inputTokens += item.input_tokens ?? 0;
        curr.outputTokens += item.output_tokens ?? 0;
        curr.cachedTokens += item.input_cached_tokens ?? 0;
        curr.requests += item.num_model_requests ?? 0;
        grouped.set(item.model, curr);
      }
    }

    if (grouped.size === 0) {
      return {
        ok: false,
        provider,
        lines: [],
        warnings: [],
        reason: "NO_USAGE_DATA",
        message: `OpenAI Usage API returned zero completion usage buckets for the past ${days} days.`,
      };
    }

    const scaleToMonth = days !== 30 && days > 0 ? 30 / days : 1;
    const lines: WorkloadLineInput[] = [];
    const warnings: string[] = [];

    for (const [rawModel, agg] of grouped.entries()) {
      const canonical = resolveCanonicalModelSlug(rawModel);
      const catalogHit = MODEL_CATALOGUE.find(
        (m) =>
          m.modelSlug === canonical ||
          m.modelId === rawModel ||
          rawModel.startsWith(m.modelSlug),
      );
      if (!catalogHit) {
        warnings.push(`Skipped unmapped OpenAI usage model "${rawModel}".`);
        continue;
      }

      const monthlyReqs = Math.max(1, Math.round(agg.requests * scaleToMonth));
      const totalIn = Math.max(1, Math.round(agg.inputTokens * scaleToMonth));
      const totalOut = Math.round(agg.outputTokens * scaleToMonth);
      const provenance = createDefaultFieldProvenance("verified_provider");
      provenance.taskType = "estimated";
      provenance.qualityRequirement = "estimated";
      provenance.batchEligibleShare = "estimated";

      const parsed = WorkloadLineSchema.safeParse({
        label: `OpenAI Usage API — ${catalogHit.displayName}`,
        provider: catalogHit.providerId,
        modelSlug: catalogHit.modelSlug,
        monthlyRequests: monthlyReqs,
        avgInputTokens: Math.max(1, Math.round(totalIn / monthlyReqs)),
        avgOutputTokens: Math.max(0, Math.round(totalOut / monthlyReqs)),
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare:
          totalIn > 0
            ? Math.min(1, Number(((agg.cachedTokens * scaleToMonth) / totalIn).toFixed(3)))
            : 0,
        batchEligibleShare: 0,
        cachedInputTokensMonthly: Math.round(agg.cachedTokens * scaleToMonth),
        dataSource: "provider_usage_api",
        inferredFields: deriveInferredFields(provenance),
        fieldProvenance: provenance,
      });

      if (parsed.success) lines.push(parsed.data);
    }

    return {
      ok: lines.length > 0,
      provider,
      lines,
      warnings,
      reason: lines.length > 0 ? undefined : "NO_USAGE_DATA",
      message:
        lines.length > 0
          ? `Synced ${lines.length} verified OpenAI usage workload(s) over ${days}d window.`
          : "No catalog-matched OpenAI usage found in window.",
    };
  }

  // Anthropic Usage API
  const startingAt = start.toISOString();
  const url = `https://api.anthropic.com/v1/organizations/usage_report/messages?starting_at=${encodeURIComponent(startingAt)}&bucket_width=1d&group_by[]=model`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "GET",
      headers: {
        "x-api-key": trimmedKey,
        "anthropic-version": "2023-06-01",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    return {
      ok: false,
      provider,
      lines: [],
      warnings: [],
      reason: "UPSTREAM_ERROR",
      message:
        err instanceof Error
          ? `Failed to connect to Anthropic Usage API: ${err.message}`
          : "Network error contacting Anthropic Usage API.",
    };
  }

  if (response.status === 401 || response.status === 403) {
    return {
      ok: false,
      provider,
      lines: [],
      warnings: [],
      reason: "UNAUTHORIZED",
      message:
        "Anthropic rejected the Admin API key or lacked read-only organization usage scope.",
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      provider,
      lines: [],
      warnings: [],
      reason: "UPSTREAM_ERROR",
      message: `Anthropic Usage API returned HTTP ${response.status}.`,
    };
  }

  const payload = (await response.json()) as {
    data?: Array<{
      results?: Array<{
        model?: string | null;
        uncached_input_tokens?: number;
        cache_read_input_tokens?: number;
        output_tokens?: number;
      }>;
    }>;
  };

  const grouped = new Map<
    string,
    { inputTokens: number; cachedTokens: number; outputTokens: number }
  >();

  for (const bucket of payload.data ?? []) {
    for (const item of bucket.results ?? []) {
      if (!item.model) continue;
      const curr = grouped.get(item.model) ?? {
        inputTokens: 0,
        cachedTokens: 0,
        outputTokens: 0,
      };
      const uncached = item.uncached_input_tokens ?? 0;
      const cacheRead = item.cache_read_input_tokens ?? 0;
      curr.inputTokens += uncached + cacheRead;
      curr.cachedTokens += cacheRead;
      curr.outputTokens += item.output_tokens ?? 0;
      grouped.set(item.model, curr);
    }
  }

  if (grouped.size === 0) {
    return {
      ok: false,
      provider,
      lines: [],
      warnings: [],
      reason: "NO_USAGE_DATA",
      message: `Anthropic Usage API returned zero token buckets for the past ${days} days.`,
    };
  }

  const scaleToMonth = days !== 30 && days > 0 ? 30 / days : 1;
  const lines: WorkloadLineInput[] = [];
  const warnings: string[] = [];

  for (const [rawModel, agg] of grouped.entries()) {
    const canonical = resolveCanonicalModelSlug(rawModel);
    const catalogHit = MODEL_CATALOGUE.find(
      (m) =>
        m.modelSlug === canonical ||
        m.modelId === rawModel ||
        rawModel.includes(m.modelSlug),
    );
    if (!catalogHit) {
      warnings.push(`Skipped unmapped Anthropic usage model "${rawModel}".`);
      continue;
    }

    const totalIn = Math.max(1, Math.round(agg.inputTokens * scaleToMonth));
    const totalOut = Math.round(agg.outputTokens * scaleToMonth);
    const estReqs = Math.max(1, Math.round(totalIn / 1200));

    const provenance = createDefaultFieldProvenance("verified_provider");
    provenance.monthlyRequests = "estimated";
    provenance.avgInputTokens = "estimated";
    provenance.avgOutputTokens = "estimated";
    provenance.taskType = "estimated";
    provenance.qualityRequirement = "estimated";
    provenance.batchEligibleShare = "estimated";

    const parsed = WorkloadLineSchema.safeParse({
      label: `Anthropic Usage API — ${catalogHit.displayName}`,
      provider: "anthropic",
      modelSlug: catalogHit.modelSlug,
      monthlyRequests: estReqs,
      avgInputTokens: Math.max(1, Math.round(totalIn / estReqs)),
      avgOutputTokens: Math.max(0, Math.round(totalOut / estReqs)),
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare:
        totalIn > 0
          ? Math.min(1, Number(((agg.cachedTokens * scaleToMonth) / totalIn).toFixed(3)))
          : 0,
      batchEligibleShare: 0,
      cachedInputTokensMonthly: Math.round(agg.cachedTokens * scaleToMonth),
      dataSource: "provider_usage_api",
      inferredFields: deriveInferredFields(provenance),
      fieldProvenance: provenance,
    });

    if (parsed.success) lines.push(parsed.data);
  }

  return {
    ok: lines.length > 0,
    provider,
    lines,
    warnings,
    reason: lines.length > 0 ? undefined : "NO_USAGE_DATA",
    message:
      lines.length > 0
        ? `Synced ${lines.length} verified Anthropic usage workload(s) over ${days}d window.`
        : "No catalog-matched Anthropic usage found in window.",
  };
}
