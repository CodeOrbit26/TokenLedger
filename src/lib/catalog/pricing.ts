import { MODEL_CATALOGUE, type CatalogModel } from "@/lib/catalog/models";

export interface ModelPricingEntry {
  readonly modelSlug: string;
  readonly inputPer1mUsd: number;
  readonly outputPer1mUsd: number;
  readonly cachedInputReadPer1mUsd: number | null;
  readonly cachedInputWritePer1mUsd: number | null;
  readonly batchDiscountRate: number;
  readonly sourceUrl: string;
  readonly checkedOn: string;
}

export const PRICING_SNAPSHOT_DATE = "2026-12-16";

export const MODEL_PRICING_REGISTRY: Record<string, ModelPricingEntry> = {
  "gpt-6.2-astra": {
    modelSlug: "gpt-6.2-astra",
    inputPer1mUsd: 8.0,
    outputPer1mUsd: 40.0,
    cachedInputReadPer1mUsd: 0.4,
    cachedInputWritePer1mUsd: 10.0,
    batchDiscountRate: 0.5,
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: "2026-12-16",
  },
  "gpt-4o": {
    modelSlug: "gpt-4o",
    inputPer1mUsd: 2.5,
    outputPer1mUsd: 10.0,
    cachedInputReadPer1mUsd: 1.25,
    cachedInputWritePer1mUsd: 2.5,
    batchDiscountRate: 0.5,
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: "2026-12-16",
  },
  "gpt-4.1": {
    modelSlug: "gpt-4.1",
    inputPer1mUsd: 2.0,
    outputPer1mUsd: 8.0,
    cachedInputReadPer1mUsd: 0.5,
    cachedInputWritePer1mUsd: 2.0,
    batchDiscountRate: 0.5,
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: "2026-12-16",
  },
  "gpt-6.1-sol": {
    modelSlug: "gpt-6.1-sol",
    inputPer1mUsd: 2.0,
    outputPer1mUsd: 10.0,
    cachedInputReadPer1mUsd: 0.1,
    cachedInputWritePer1mUsd: 2.5,
    batchDiscountRate: 0.5,
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: "2026-12-16",
  },
  "gpt-4.1-mini": {
    modelSlug: "gpt-4.1-mini",
    inputPer1mUsd: 0.4,
    outputPer1mUsd: 1.6,
    cachedInputReadPer1mUsd: 0.1,
    cachedInputWritePer1mUsd: 0.4,
    batchDiscountRate: 0.5,
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: "2026-12-16",
  },
  "gpt-6-luna": {
    modelSlug: "gpt-6-luna",
    inputPer1mUsd: 0.1,
    outputPer1mUsd: 0.5,
    cachedInputReadPer1mUsd: 0.01,
    cachedInputWritePer1mUsd: 0.125,
    batchDiscountRate: 0.5,
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: "2026-12-16",
  },
  "gpt-4o-mini": {
    modelSlug: "gpt-4o-mini",
    inputPer1mUsd: 0.15,
    outputPer1mUsd: 0.6,
    cachedInputReadPer1mUsd: 0.075,
    cachedInputWritePer1mUsd: 0.15,
    batchDiscountRate: 0.5,
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: "2026-12-16",
  },
  "claude-opus-5-5": {
    modelSlug: "claude-opus-5-5",
    inputPer1mUsd: 4.0,
    outputPer1mUsd: 20.0,
    cachedInputReadPer1mUsd: 0.2,
    cachedInputWritePer1mUsd: 5.0,
    batchDiscountRate: 0.5,
    sourceUrl: "https://www.anthropic.com/pricing",
    checkedOn: "2026-12-16",
  },
  "claude-sonnet-5-5": {
    modelSlug: "claude-sonnet-5-5",
    inputPer1mUsd: 2.0,
    outputPer1mUsd: 10.0,
    cachedInputReadPer1mUsd: 0.1,
    cachedInputWritePer1mUsd: 2.5,
    batchDiscountRate: 0.5,
    sourceUrl: "https://www.anthropic.com/pricing",
    checkedOn: "2026-12-16",
  },
  "claude-haiku-5-5": {
    modelSlug: "claude-haiku-5-5",
    inputPer1mUsd: 0.1,
    outputPer1mUsd: 0.5,
    cachedInputReadPer1mUsd: 0.01,
    cachedInputWritePer1mUsd: 0.125,
    batchDiscountRate: 0.5,
    sourceUrl: "https://www.anthropic.com/pricing",
    checkedOn: "2026-12-16",
  },
  "gemini-4-carbon": {
    modelSlug: "gemini-4-carbon",
    inputPer1mUsd: 4.0,
    outputPer1mUsd: 20.0,
    cachedInputReadPer1mUsd: 0.2,
    cachedInputWritePer1mUsd: 4.0,
    batchDiscountRate: 0.5,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedOn: "2026-12-16",
  },
  "gemini-4-hydrogen": {
    modelSlug: "gemini-4-hydrogen",
    inputPer1mUsd: 1.5,
    outputPer1mUsd: 7.5,
    cachedInputReadPer1mUsd: 0.075,
    cachedInputWritePer1mUsd: 1.5,
    batchDiscountRate: 0.5,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedOn: "2026-12-16",
  },
  "gemini-3.1-flash-lite": {
    modelSlug: "gemini-3.1-flash-lite",
    inputPer1mUsd: 0.1,
    outputPer1mUsd: 0.4,
    cachedInputReadPer1mUsd: 0.025,
    cachedInputWritePer1mUsd: 0.1,
    batchDiscountRate: 0.5,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedOn: "2026-12-16",
  },
  "mistral-large-4": {
    modelSlug: "mistral-large-4",
    inputPer1mUsd: 1.36,
    outputPer1mUsd: 4.18,
    cachedInputReadPer1mUsd: 0.14,
    cachedInputWritePer1mUsd: 1.36,
    batchDiscountRate: 0.5,
    sourceUrl: "https://mistral.ai/pricing",
    checkedOn: "2026-12-16",
  },
  "mistral-small-latest": {
    modelSlug: "mistral-small-latest",
    inputPer1mUsd: 0.15,
    outputPer1mUsd: 0.6,
    cachedInputReadPer1mUsd: 0.015,
    cachedInputWritePer1mUsd: 0.15,
    batchDiscountRate: 0.5,
    sourceUrl: "https://mistral.ai/pricing",
    checkedOn: "2026-12-16",
  },
  "ministral-3b-2512": {
    modelSlug: "ministral-3b-2512",
    inputPer1mUsd: 0.1,
    outputPer1mUsd: 0.1,
    cachedInputReadPer1mUsd: 0.01,
    cachedInputWritePer1mUsd: 0.1,
    batchDiscountRate: 0.5,
    sourceUrl: "https://mistral.ai/pricing",
    checkedOn: "2026-12-16",
  },
  "deepseek-v4-pro": {
    modelSlug: "deepseek-v4-pro",
    inputPer1mUsd: 1.32,
    outputPer1mUsd: 3.96,
    cachedInputReadPer1mUsd: 0.044,
    cachedInputWritePer1mUsd: 1.32,
    batchDiscountRate: 0.0,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedOn: "2026-12-16",
  },
  "deepseek-flash": {
    modelSlug: "deepseek-flash",
    inputPer1mUsd: 0.3,
    outputPer1mUsd: 1.2,
    cachedInputReadPer1mUsd: 0.006,
    cachedInputWritePer1mUsd: 0.3,
    batchDiscountRate: 0.0,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedOn: "2026-12-16",
  },
  "deepseek-flash-offpeak": {
    modelSlug: "deepseek-flash-offpeak",
    inputPer1mUsd: 0.15,
    outputPer1mUsd: 0.6,
    cachedInputReadPer1mUsd: 0.003,
    cachedInputWritePer1mUsd: 0.15,
    batchDiscountRate: 0.0,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedOn: "2026-12-16",
  },
  "llama-3.3-70b-versatile": {
    modelSlug: "llama-3.3-70b-versatile",
    inputPer1mUsd: 0.59,
    outputPer1mUsd: 0.79,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    batchDiscountRate: 0.0,
    sourceUrl: "https://groq.com/pricing",
    checkedOn: "2026-12-16",
  },
  "llama-4-maverick-17b-128e-instruct": {
    modelSlug: "llama-4-maverick-17b-128e-instruct",
    inputPer1mUsd: 0.2,
    outputPer1mUsd: 0.6,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    batchDiscountRate: 0.0,
    sourceUrl: "https://groq.com/pricing",
    checkedOn: "2026-12-16",
  },
  "llama-3.1-8b-instant": {
    modelSlug: "llama-3.1-8b-instant",
    inputPer1mUsd: 0.05,
    outputPer1mUsd: 0.08,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    batchDiscountRate: 0.0,
    sourceUrl: "https://groq.com/pricing",
    checkedOn: "2026-12-16",
  },
};

export interface ModelWithPricing {
  readonly model: CatalogModel;
  readonly pricing: ModelPricingEntry;
}

export function getModelWithPricing(
  modelSlug: string,
): ModelWithPricing | undefined {
  const model = MODEL_CATALOGUE.find((m) => m.modelSlug === modelSlug);
  const pricing = MODEL_PRICING_REGISTRY[modelSlug];
  if (!model || !pricing) return undefined;
  return { model, pricing };
}

export function listAllModelsWithPricing(): ModelWithPricing[] {
  return MODEL_CATALOGUE.flatMap((model) => {
    const pricing = MODEL_PRICING_REGISTRY[model.modelSlug];
    return pricing ? [{ model, pricing }] : [];
  });
}
