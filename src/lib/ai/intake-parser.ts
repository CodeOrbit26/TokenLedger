import OpenAI from "openai";
import { getServerEnv } from "@/config/env";
import { MODEL_CATALOGUE } from "@/lib/catalog/models";
import { logEvent } from "@/lib/logger";
import {
  PlainEnglishIntakeOutputSchema,
  type PlainEnglishIntakeOutput,
  type WorkloadLineInput,
} from "@/lib/schemas/workload";
import {
  assertAndReserveAiBudget,
  reconcileReservedAiSpend,
  WORST_CASE_INTAKE_COST_USD,
} from "@/lib/security/spend-guard";

export const INTAKE_SYSTEM_PROMPT = `You are a precise infrastructure workload parser for an LLM cost-analysis tool.
Convert the user's plain-English description of their AI product or API usage into a strict JSON object matching the schema:
{
  "lines": [
    {
      "label": string,
      "provider": "openai" | "anthropic" | "google" | "mistral" | "deepseek" | "groq",
      "modelSlug": string,
      "monthlyRequests": integer >= 1,
      "avgInputTokens": integer >= 1,
      "avgOutputTokens": integer >= 0,
      "taskType": "chat" | "classification_extraction" | "summarisation" | "code_generation" | "rag_qa" | "agentic_multi_step",
      "qualityRequirement": "must_stay_frontier" | "good_enough" | "cheapest_that_works",
      "repeatedPrefixShare": number between 0 and 1,
      "batchEligibleShare": number between 0 and 1,
      "inferredFields": string[]
    }
  ],
  "notes": string
}

Supported modelSlug values by provider:
- openai: "gpt-6.2-astra", "gpt-4o", "gpt-4.1", "gpt-6.1-sol", "gpt-4.1-mini", "gpt-6-luna", "gpt-4o-mini"
- anthropic: "claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"
- google: "gemini-4-carbon", "gemini-4-hydrogen", "gemini-3.1-flash-lite"
- mistral: "mistral-large-4", "mistral-small-latest", "ministral-3b-2512"
- deepseek: "deepseek-v4-pro", "deepseek-flash", "deepseek-flash-offpeak"
- groq: "llama-3.3-70b-versatile", "llama-4-maverick-17b-128e-instruct", "llama-3.1-8b-instant"

Rules:
1. Split distinct use cases into separate items in "lines".
2. Map model mentions to the closest supported modelSlug above. If the user says "GPT-4-class", use "gpt-4o".
3. List every estimated or defaulted field name in "inferredFields" (using camelCase field names such as "avgInputTokens", "avgOutputTokens", "repeatedPrefixShare", "batchEligibleShare", "qualityRequirement", "modelSlug").
4. Default estimates when omitted (always include in "inferredFields"):
   - avgInputTokens: chat=1200, classification_extraction=500, summarisation=2500, code_generation=2000, rag_qa=3000, agentic_multi_step=4000
   - avgOutputTokens: chat=350, classification_extraction=80, summarisation=400, code_generation=600, rag_qa=450, agentic_multi_step=900
   - repeatedPrefixShare: 0.55 if "system prompt" or "shared context" is mentioned, else 0.25
   - batchEligibleShare: 0.90 if "nightly", "batch", "offline", or "async" is mentioned, else 0.0
   - qualityRequirement: "good_enough" unless the user specifies frontier-only or cheapest-possible.
5. Output ONLY valid JSON. Do not calculate dollar costs.`;

export type IntakeParseResult =
  | {
      ok: true;
      data: PlainEnglishIntakeOutput;
      estimatedCostUsd: number;
    }
  | {
      ok: false;
      fallbackReason:
        | "AI_DISABLED"
        | "BUDGET_EXCEEDED"
        | "TIMEOUT"
        | "INVALID_OUTPUT"
        | "PROVIDER_ERROR";
      message: string;
    };

function normalizeCatalogLines(
  lines: WorkloadLineInput[],
): WorkloadLineInput[] {
  return lines.map((line) => {
    const exact = MODEL_CATALOGUE.find((m) => m.modelSlug === line.modelSlug);
    if (exact) {
      return {
        ...line,
        provider: exact.provider,
      };
    }
    const providerDefault =
      MODEL_CATALOGUE.find((m) => m.provider === line.provider) ??
      MODEL_CATALOGUE[1]!;
    const inferred = new Set(line.inferredFields);
    inferred.add("modelSlug");
    return {
      ...line,
      provider: providerDefault.provider,
      modelSlug: providerDefault.modelSlug,
      inferredFields: Array.from(inferred),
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
    lines: normalizeCatalogLines(validated.lines),
  };
}

export async function parsePlainEnglishWorkload(
  description: string,
): Promise<IntakeParseResult> {
  const env = getServerEnv();
  if (!env.OPENAI_API_KEY) {
    return {
      ok: false,
      fallbackReason: "AI_DISABLED",
      message:
        "AI intake is currently turned off (no server API key configured). Enter or edit your workload lines directly below.",
    };
  }

  try {
    await assertAndReserveAiBudget(WORST_CASE_INTAKE_COST_USD);
  } catch {
    return {
      ok: false,
      fallbackReason: "BUDGET_EXCEEDED",
      message:
        "Daily AI intake safety limit reached. Manual workload configuration remains 100% available below.",
    };
  }

  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });

  try {
    const completion = await client.chat.completions.create(
      {
        model: env.OPENAI_INTAKE_MODEL,
        temperature: 0.1,
        max_tokens: 700,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: INTAKE_SYSTEM_PROMPT },
          { role: "user", content: description },
        ],
      },
      { signal: AbortSignal.timeout(8000) },
    );

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      reconcileReservedAiSpend(WORST_CASE_INTAKE_COST_USD, 0.001);
      return {
        ok: false,
        fallbackReason: "INVALID_OUTPUT",
        message:
          "The intake parser returned an empty response. Please use the manual form below.",
      };
    }

    const inputTokens = completion.usage?.prompt_tokens ?? 500;
    const outputTokens = completion.usage?.completion_tokens ?? 350;
    const actualCostUsd =
      (inputTokens / 1_000_000) * 0.15 + (outputTokens / 1_000_000) * 0.6;
    reconcileReservedAiSpend(WORST_CASE_INTAKE_COST_USD, actualCostUsd);

    const validated = validateParsedIntakeJson(content);
    return {
      ok: true,
      data: validated,
      estimatedCostUsd: actualCostUsd,
    };
  } catch (error) {
    reconcileReservedAiSpend(WORST_CASE_INTAKE_COST_USD, 0.0005);

    if (error instanceof Error && error.name === "TimeoutError") {
      logEvent("warn", "ai_intake_timeout");
      return {
        ok: false,
        fallbackReason: "TIMEOUT",
        message:
          "Plain-English extraction timed out after 8 seconds. Please complete or adjust the manual form below.",
      };
    }

    logEvent("warn", "ai_intake_fallback", {
      error: error instanceof Error ? error.message : String(error),
    });

    if (error instanceof SyntaxError || error?.constructor?.name === "ZodError") {
      return {
        ok: false,
        fallbackReason: "INVALID_OUTPUT",
        message:
          "Could not safely validate the extracted workload fields. Switched to the manual builder.",
      };
    }

    return {
      ok: false,
      fallbackReason: "PROVIDER_ERROR",
      message:
        "AI intake service is temporarily unavailable. You can configure your workload directly below.",
    };
  }
}
