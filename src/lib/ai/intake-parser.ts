import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { getServerEnv } from "@/config/env";
import { MODEL_CATALOGUE, resolveCanonicalModelSlug } from "@/lib/catalog/models";
import { logEvent } from "@/lib/logger";
import {
  PlainEnglishIntakeOutputSchema,
  type ExtractedWorkloadLine,
  type PlainEnglishIntakeOutput,
} from "@/lib/schemas/workload";
import {
  assertAndReserveAiBudget,
  reconcileReservedAiSpend,
  WORST_CASE_INTAKE_COST_USD,
} from "@/lib/security/spend-guard";

export const INTAKE_TIMEOUT_MS = 8000;
export const INTAKE_MAX_RETRIES = 1;
export const DEFAULT_GEMINI_INTAKE_MODEL = "gemini-2.5-flash";

// Official Gemini 2.5 Flash pay-as-you-go rates (USD per 1M tokens)
const GEMINI_INPUT_RATE_PER_1M_USD = 0.3;
const GEMINI_OUTPUT_RATE_PER_1M_USD = 2.5;

const PROVENANCE_ENUM = ["explicit", "inferred", "missing"];

const PROVENANCE_FIELD_SCHEMA: Schema = {
  type: Type.STRING,
  enum: PROVENANCE_ENUM,
};

export const INTAKE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    lines: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          provider: {
            type: Type.STRING,
            nullable: true,
            enum: [
              "openai",
              "anthropic",
              "google",
              "aws_bedrock",
              "mistral",
              "deepseek",
              "groq",
              "together_ai",
              "fireworks_ai",
            ],
          },
          modelSlug: { type: Type.STRING, nullable: true },
          monthlyRequests: { type: Type.INTEGER, nullable: true },
          avgInputTokens: { type: Type.INTEGER, nullable: true },
          avgOutputTokens: { type: Type.INTEGER, nullable: true },
          taskType: {
            type: Type.STRING,
            enum: [
              "chat",
              "classification_extraction",
              "summarisation",
              "code_generation",
              "rag_qa",
              "agentic_multi_step",
            ],
          },
          qualityRequirement: {
            type: Type.STRING,
            nullable: true,
            enum: ["must_stay_frontier", "good_enough", "cheapest_that_works"],
          },
          repeatedPrefixShare: { type: Type.NUMBER, nullable: true },
          batchEligibleShare: { type: Type.NUMBER, nullable: true },
          fieldProvenance: {
            type: Type.OBJECT,
            properties: {
              label: PROVENANCE_FIELD_SCHEMA,
              provider: PROVENANCE_FIELD_SCHEMA,
              modelSlug: PROVENANCE_FIELD_SCHEMA,
              monthlyRequests: PROVENANCE_FIELD_SCHEMA,
              avgInputTokens: PROVENANCE_FIELD_SCHEMA,
              avgOutputTokens: PROVENANCE_FIELD_SCHEMA,
              taskType: PROVENANCE_FIELD_SCHEMA,
              qualityRequirement: PROVENANCE_FIELD_SCHEMA,
              repeatedPrefixShare: PROVENANCE_FIELD_SCHEMA,
              batchEligibleShare: PROVENANCE_FIELD_SCHEMA,
            },
            required: [
              "label",
              "provider",
              "modelSlug",
              "monthlyRequests",
              "avgInputTokens",
              "avgOutputTokens",
              "taskType",
              "qualityRequirement",
              "repeatedPrefixShare",
              "batchEligibleShare",
            ],
          },
        },
        required: [
          "label",
          "provider",
          "modelSlug",
          "monthlyRequests",
          "avgInputTokens",
          "avgOutputTokens",
          "taskType",
          "qualityRequirement",
          "repeatedPrefixShare",
          "batchEligibleShare",
          "fieldProvenance",
        ],
      },
    },
    notes: { type: Type.STRING },
  },
  required: ["lines", "notes"],
};

export const INTAKE_SYSTEM_PROMPT = `You are a precise infrastructure workload parser for an LLM cost-analysis tool.
Convert the user's plain-English description of their AI product or API usage into a strict JSON object matching this exact schema:
{
  "lines": [
    {
      "label": string,
      "provider": "openai" | "anthropic" | "google" | "aws_bedrock" | "mistral" | "deepseek" | "groq" | "together_ai" | "fireworks_ai" | null,
      "modelSlug": string | null,
      "monthlyRequests": integer >= 1 | null,
      "avgInputTokens": integer >= 1 | null,
      "avgOutputTokens": integer >= 0 | null,
      "taskType": "chat" | "classification_extraction" | "summarisation" | "code_generation" | "rag_qa" | "agentic_multi_step",
      "qualityRequirement": "must_stay_frontier" | "good_enough" | "cheapest_that_works" | null,
      "repeatedPrefixShare": number between 0 and 1 | null,
      "batchEligibleShare": number between 0 and 1 | null,
      "fieldProvenance": {
        "label": "explicit" | "inferred" | "missing",
        "provider": "explicit" | "inferred" | "missing",
        "modelSlug": "explicit" | "inferred" | "missing",
        "monthlyRequests": "explicit" | "inferred" | "missing",
        "avgInputTokens": "explicit" | "inferred" | "missing",
        "avgOutputTokens": "explicit" | "inferred" | "missing",
        "taskType": "explicit" | "inferred" | "missing",
        "qualityRequirement": "explicit" | "inferred" | "missing",
        "repeatedPrefixShare": "explicit" | "inferred" | "missing",
        "batchEligibleShare": "explicit" | "inferred" | "missing"
      }
    }
  ],
  "notes": string
}

Supported modelSlug values by provider:
- openai: "gpt-6.3-astra", "gpt-4o", "gpt-4.1", "gpt-6.2-sol", "gpt-6.1-terra", "gpt-4.1-mini", "gpt-6-luna", "gpt-4o-mini"
- anthropic: "claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"
- google: "gemini-4-carbon", "gemini-4-hydrogen", "gemini-3.1-flash-lite"
- aws_bedrock: "amazon-nova-premier", "amazon-nova-pro", "amazon-nova-lite", "amazon-nova-micro", "bedrock-llama-3.3-70b"
- mistral: "mistral-large-4", "mistral-small-latest", "ministral-3b-2512"
- deepseek: "deepseek-v4-pro", "deepseek-flash"
- groq: "llama-3.3-70b-versatile", "llama-4-maverick-17b-128e-instruct", "llama-3.1-8b-instant"
- together_ai: "together-deepseek-v4-pro", "together-llama-3.3-70b", "together-deepseek-flash", "together-llama-3.1-8b"
- fireworks_ai: "fireworks-kimi-k3.1-pro", "fireworks-glm-5.3", "fireworks-deepseek-v4.1-flash", "fireworks-glm-5.3-flash"

CRITICAL PROVENANCE RULES:
1. Split distinct use cases into separate items in "lines".
2. NEVER invent precise token counts, request volumes, or provider names when absent.
   - If the user stated a value directly (e.g. "40,000 chats per month"), set fieldProvenance to "explicit".
   - If the user implied a value qualitatively without naming exact numbers/models (e.g. "GPT-class" -> openai / gpt-4o; "every night" -> batchEligibleShare 0.9; "long system prompt" -> repeatedPrefixShare 0.55; task category implied from "support bot"), set fieldProvenance to "inferred".
   - If the user gave NO cue for avgInputTokens, avgOutputTokens, monthlyRequests, provider, modelSlug, repeatedPrefixShare, batchEligibleShare, or qualityRequirement, set that field value to null and set its fieldProvenance to "missing".
3. Output ONLY valid JSON. Do not calculate dollar costs.`;

export type IntakeFallbackReason =
  | "AI_DISABLED"
  | "BUDGET_EXCEEDED"
  | "RATE_LIMITED"
  | "INVALID_KEY"
  | "TIMEOUT"
  | "INVALID_OUTPUT"
  | "PROVIDER_ERROR";

export type IntakeParseResult =
  | {
      ok: true;
      data: PlainEnglishIntakeOutput;
      estimatedCostUsd: number;
      attempts: number;
      usedPersonalKey: boolean;
    }
  | {
      ok: false;
      fallbackReason: IntakeFallbackReason;
      message: string;
      attempts: number;
      usedPersonalKey: boolean;
    };

export interface IntakeCompletionResponse {
  content: string | null;
  promptTokens?: number;
  completionTokens?: number;
}

export interface IntakeClientAdapter {
  complete(params: {
    model: string;
    systemPrompt: string;
    userPrompt: string;
    signal: AbortSignal;
  }): Promise<IntakeCompletionResponse>;
}

function sanitizeProviderError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED_KEY]")
    .replace(/([?&](?:key|api_key|apiKey)=)[^&\s]+/gi, "$1[REDACTED]");
}

function isQuotaOrRateLimitError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const status = (error as { status?: number }).status;
  if (status === 429) return true;
  return /RESOURCE_EXHAUSTED|quota|rate.?limit|429/i.test(error.message);
}

function isInvalidKeyError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const status = (error as { status?: number }).status;
  if (status === 401 || status === 403) return true;
  if (
    status === 400 &&
    /API.?KEY|api_key_invalid|key not valid|unauthenticated|permission/i.test(
      error.message,
    )
  ) {
    return true;
  }
  return /API_KEY_INVALID|API key not valid|API key expired/i.test(error.message);
}

export function createGeminiAdapter(apiKey: string): IntakeClientAdapter {
  const ai = new GoogleGenAI({ apiKey });
  return {
    async complete({ model, systemPrompt, userPrompt, signal }) {
      const response = await ai.models.generateContent({
        model,
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.1,
          maxOutputTokens: 1000,
          responseMimeType: "application/json",
          responseSchema: INTAKE_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingBudget: 0,
          },
          abortSignal: signal,
        },
      });

      const usage = response.usageMetadata;
      const completionTokens =
        usage?.candidatesTokenCount !== undefined ||
        usage?.thoughtsTokenCount !== undefined
          ? (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0)
          : undefined;

      return {
        content: response.text ?? null,
        promptTokens: usage?.promptTokenCount,
        completionTokens,
      };
    },
  };
}

function normalizeExtractedLines(
  lines: ExtractedWorkloadLine[],
): ExtractedWorkloadLine[] {
  return lines.map((line) => {
    const provenance = { ...line.fieldProvenance };
    let provider = line.provider;
    let modelSlug = line.modelSlug ? resolveCanonicalModelSlug(line.modelSlug) : null;

    if (modelSlug) {
      const exact = MODEL_CATALOGUE.find((m) => m.modelSlug === modelSlug);
      if (exact) {
        provider = exact.provider;
      } else if (provider) {
        const providerFallback = MODEL_CATALOGUE.find(
          (m) => m.provider === provider,
        );
        if (providerFallback) {
          modelSlug = providerFallback.modelSlug;
          provenance.modelSlug = "inferred";
        } else {
          modelSlug = null;
          provenance.modelSlug = "missing";
        }
      } else {
        modelSlug = null;
        provenance.modelSlug = "missing";
      }
    } else {
      provenance.modelSlug = "missing";
    }

    if (!provider) {
      provenance.provider = "missing";
    }
    if (line.monthlyRequests === null) {
      provenance.monthlyRequests = "missing";
    }
    if (line.avgInputTokens === null) {
      provenance.avgInputTokens = "missing";
    }
    if (line.avgOutputTokens === null) {
      provenance.avgOutputTokens = "missing";
    }
    if (line.qualityRequirement === null) {
      provenance.qualityRequirement = "missing";
    }
    if (line.repeatedPrefixShare === null) {
      provenance.repeatedPrefixShare = "missing";
    }
    if (line.batchEligibleShare === null) {
      provenance.batchEligibleShare = "missing";
    }

    return {
      ...line,
      provider,
      modelSlug,
      fieldProvenance: provenance,
    };
  });
}

export function validateParsedIntakeJson(
  rawJson: string,
): PlainEnglishIntakeOutput {
  const parsed = JSON.parse(rawJson) as unknown;
  const validated = PlainEnglishIntakeOutputSchema.parse(parsed);
  return {
    ...validated,
    lines: normalizeExtractedLines(validated.lines),
  };
}

function isRetryableProviderError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "TimeoutError" || error.name === "AbortError") {
    return false;
  }
  if (isInvalidKeyError(error)) {
    return false;
  }
  const status = (error as { status?: number }).status;
  if (typeof status === "number") {
    return status === 429 || status >= 500;
  }
  return true;
}

export async function parsePlainEnglishWorkload(
  description: string,
  options?: {
    adapter?: IntakeClientAdapter;
    personalApiKey?: string;
    timeoutMs?: number;
    maxRetries?: number;
  },
): Promise<IntakeParseResult> {
  const env = getServerEnv();
  const rawPersonalKey = options?.personalApiKey?.trim() ?? "";
  const usedPersonalKey = rawPersonalKey.length > 0;

  if (usedPersonalKey) {
    if (
      rawPersonalKey.length < 20 ||
      rawPersonalKey.length > 256 ||
      /\s/.test(rawPersonalKey)
    ) {
      return {
        ok: false,
        fallbackReason: "INVALID_KEY",
        message:
          "That Gemini API key format looks invalid. Enter your key again or continue manually.",
        attempts: 0,
        usedPersonalKey: true,
      };
    }
  }

  if (!options?.adapter && !usedPersonalKey && !env.GEMINI_API_KEY) {
    return {
      ok: false,
      fallbackReason: "AI_DISABLED",
      message:
        "AI intake is currently turned off (no server API key configured). Use your own Gemini API key temporarily or configure your workload manually.",
      attempts: 0,
      usedPersonalKey: false,
    };
  }

  // Request-scoped client only — never cached or persisted for personal keys.
  const adapter =
    options?.adapter ??
    createGeminiAdapter(usedPersonalKey ? rawPersonalKey : env.GEMINI_API_KEY);
  const timeoutMs = options?.timeoutMs ?? INTAKE_TIMEOUT_MS;
  // Personal keys strictly run a single attempt with zero automatic retries.
  const maxRetries = usedPersonalKey
    ? 0
    : Math.min(2, Math.max(0, options?.maxRetries ?? INTAKE_MAX_RETRIES));

  let attempts = 0;

  while (attempts <= maxRetries) {
    attempts += 1;

    if (!usedPersonalKey) {
      try {
        await assertAndReserveAiBudget(WORST_CASE_INTAKE_COST_USD);
      } catch {
        return {
          ok: false,
          fallbackReason: "BUDGET_EXCEEDED",
          message:
            "Daily shared AI intake limit ($5.00/day) reached. You can temporarily use your own Gemini API key or continue manually.",
          attempts: attempts - 1,
          usedPersonalKey: false,
        };
      }
    }

    try {
      const response = await adapter.complete({
        model: env.GEMINI_INTAKE_MODEL,
        systemPrompt: INTAKE_SYSTEM_PROMPT,
        userPrompt: description,
        signal: AbortSignal.timeout(timeoutMs),
      });

      const inputTokens = response.promptTokens ?? 800;
      const outputTokens = response.completionTokens ?? 450;
      const estimatedCostUsd = usedPersonalKey
        ? 0
        : (inputTokens / 1_000_000) * GEMINI_INPUT_RATE_PER_1M_USD +
          (outputTokens / 1_000_000) * GEMINI_OUTPUT_RATE_PER_1M_USD;

      if (!usedPersonalKey) {
        reconcileReservedAiSpend(WORST_CASE_INTAKE_COST_USD, estimatedCostUsd);
      }

      if (!response.content) {
        return {
          ok: false,
          fallbackReason: "INVALID_OUTPUT",
          message:
            "The AI parser returned an empty response. Complete your workload details manually.",
          attempts,
          usedPersonalKey,
        };
      }

      const validated = validateParsedIntakeJson(response.content);
      return {
        ok: true,
        data: validated,
        estimatedCostUsd,
        attempts,
        usedPersonalKey,
      };
    } catch (error) {
      if (!usedPersonalKey) {
        reconcileReservedAiSpend(WORST_CASE_INTAKE_COST_USD, 0.0005);
      }

      if (
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError")
      ) {
        logEvent("warn", "ai_intake_timeout", {
          attempts,
          keySource: usedPersonalKey ? "personal" : "shared",
        });
        return {
          ok: false,
          fallbackReason: "TIMEOUT",
          message: usedPersonalKey
            ? "The request using your personal key timed out. Your key was cleared; re-enter it to retry or continue manually."
            : "Plain-English extraction timed out. Retry, use your own Gemini API key, or continue manually.",
          attempts,
          usedPersonalKey,
        };
      }

      if (
        error instanceof SyntaxError ||
        error?.constructor?.name === "ZodError"
      ) {
        logEvent("warn", "ai_intake_schema_error", {
          attempts,
          keySource: usedPersonalKey ? "personal" : "shared",
        });
        return {
          ok: false,
          fallbackReason: "INVALID_OUTPUT",
          message:
            "Extracted JSON did not match the workload schema. Switched to manual configuration.",
          attempts,
          usedPersonalKey,
        };
      }

      if (isInvalidKeyError(error)) {
        logEvent("warn", "ai_intake_invalid_key", {
          attempts,
          keySource: usedPersonalKey ? "personal" : "shared",
          error: sanitizeProviderError(error),
        });
        return {
          ok: false,
          fallbackReason: "INVALID_KEY",
          message: usedPersonalKey
            ? "Your personal Gemini API key was rejected by Google. It has been discarded — re-enter a valid key or continue manually."
            : "The server's shared Gemini API key was rejected. You can temporarily use your own Gemini API key or continue manually.",
          attempts,
          usedPersonalKey,
        };
      }

      if (isQuotaOrRateLimitError(error)) {
        if (!usedPersonalKey && attempts <= maxRetries) {
          logEvent("warn", "ai_intake_retrying", {
            attempt: attempts,
            keySource: "shared",
            error: sanitizeProviderError(error),
          });
          continue;
        }
        logEvent("warn", "ai_intake_rate_limited", {
          attempts,
          keySource: usedPersonalKey ? "personal" : "shared",
          error: sanitizeProviderError(error),
        });
        return {
          ok: false,
          fallbackReason: "RATE_LIMITED",
          message: usedPersonalKey
            ? "Your personal Gemini API key hit a quota or rate limit (HTTP 429). Your key was discarded — try again later or continue manually."
            : "The shared Gemini service hit its quota or rate limit. You can temporarily use your own Gemini API key or continue manually.",
          attempts,
          usedPersonalKey,
        };
      }

      if (attempts <= maxRetries && isRetryableProviderError(error)) {
        logEvent("warn", "ai_intake_retrying", {
          attempt: attempts,
          keySource: "shared",
          error: sanitizeProviderError(error),
        });
        continue;
      }

      logEvent("warn", "ai_intake_fallback", {
        attempts,
        keySource: usedPersonalKey ? "personal" : "shared",
        error: sanitizeProviderError(error),
      });

      return {
        ok: false,
        fallbackReason: "PROVIDER_ERROR",
        message: usedPersonalKey
          ? "Gemini returned a temporary error for your personal key. Your key was discarded — re-enter it to retry or continue manually."
          : "AI intake service is temporarily unavailable. You can temporarily use your own Gemini API key or configure your workload manually.",
        attempts,
        usedPersonalKey,
      };
    }
  }

  return {
    ok: false,
    fallbackReason: "PROVIDER_ERROR",
    message:
      "AI intake could not complete after retries. Manual workload entry is ready.",
    attempts,
    usedPersonalKey,
  };
}
