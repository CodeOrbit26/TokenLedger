import { MODEL_CATALOGUE, type CatalogModel } from "@/lib/catalog/models";

export const PRICING_SNAPSHOT_DATE = "2026-12-16";
export const PRICING_VERSION = "2026-12-16.v1";

export interface ModelPricingEntry {
  readonly modelSlug: string;
  readonly pricingVersion: string;
  readonly availability: "available" | "unavailable";
  readonly inputPer1mUsd: number;
  readonly outputPer1mUsd: number;
  readonly cachedInputReadPer1mUsd: number | null;
  readonly cachedInputWritePer1mUsd: number | null;
  readonly cacheMinPrefixTokens: number | null;
  readonly cacheLifetimeDescription: string | null;
  readonly batchDiscountRate: number;
  readonly batchConditions: string | null;
  readonly longContextThresholdTokens?: number;
  readonly longContextMultiplier?: number;
  readonly pricingConditions: string;
  readonly sourceUrl: string;
  readonly checkedOn: string;
}

export const MODEL_PRICING_REGISTRY: Record<string, ModelPricingEntry> = {
  "gpt-6.2-astra": {
    modelSlug: "gpt-6.2-astra",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 8.0,
    outputPer1mUsd: 40.0,
    cachedInputReadPer1mUsd: 0.4,
    cachedInputWritePer1mUsd: 10.0,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5–10m inactivity TTL (1.25x write)",
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    pricingConditions: "Standard <=272K context window rate.",
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "gpt-4o": {
    modelSlug: "gpt-4o",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 2.5,
    outputPer1mUsd: 10.0,
    cachedInputReadPer1mUsd: 1.25,
    cachedInputWritePer1mUsd: 2.5,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5–10m inactivity TTL (automatic)",
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    pricingConditions: "Standard <=128K context rate.",
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "gpt-4.1": {
    modelSlug: "gpt-4.1",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 2.0,
    outputPer1mUsd: 8.0,
    cachedInputReadPer1mUsd: 0.5,
    cachedInputWritePer1mUsd: 2.0,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5–10m inactivity TTL (automatic)",
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    pricingConditions: "Flat rate across 1M context window.",
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "gpt-6.1-sol": {
    modelSlug: "gpt-6.1-sol",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 2.0,
    outputPer1mUsd: 10.0,
    cachedInputReadPer1mUsd: 0.1,
    cachedInputWritePer1mUsd: 2.5,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5–10m inactivity TTL (1.25x write)",
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    pricingConditions: "Standard <=272K context window rate.",
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "gpt-4.1-mini": {
    modelSlug: "gpt-4.1-mini",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 0.4,
    outputPer1mUsd: 1.6,
    cachedInputReadPer1mUsd: 0.1,
    cachedInputWritePer1mUsd: 0.4,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5–10m inactivity TTL (automatic)",
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    pricingConditions: "Flat rate across 1M context window.",
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "gpt-6-luna": {
    modelSlug: "gpt-6-luna",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 0.1,
    outputPer1mUsd: 0.5,
    cachedInputReadPer1mUsd: 0.01,
    cachedInputWritePer1mUsd: 0.125,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5–10m inactivity TTL (1.25x write)",
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    pricingConditions: "Standard <=272K context window rate.",
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "gpt-4o-mini": {
    modelSlug: "gpt-4o-mini",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 0.15,
    outputPer1mUsd: 0.6,
    cachedInputReadPer1mUsd: 0.075,
    cachedInputWritePer1mUsd: 0.15,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5–10m inactivity TTL (automatic)",
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    pricingConditions: "Standard <=128K context rate.",
    sourceUrl: "https://openai.com/api/pricing/",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "claude-opus-5-5": {
    modelSlug: "claude-opus-5-5",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 4.0,
    outputPer1mUsd: 20.0,
    cachedInputReadPer1mUsd: 0.2,
    cachedInputWritePer1mUsd: 5.0,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5m sliding TTL (1.25x write)",
    batchDiscountRate: 0.5,
    batchConditions: "Anthropic Message Batches API (24h window)",
    pricingConditions: "Global routing; US-only inference adds 1.1x.",
    sourceUrl: "https://www.anthropic.com/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "claude-sonnet-5-5": {
    modelSlug: "claude-sonnet-5-5",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 2.0,
    outputPer1mUsd: 10.0,
    cachedInputReadPer1mUsd: 0.1,
    cachedInputWritePer1mUsd: 2.5,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5m sliding TTL (1.25x write)",
    batchDiscountRate: 0.5,
    batchConditions: "Anthropic Message Batches API (24h window)",
    pricingConditions: "Global routing; US-only inference adds 1.1x.",
    sourceUrl: "https://www.anthropic.com/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "claude-haiku-5-5": {
    modelSlug: "claude-haiku-5-5",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 0.1,
    outputPer1mUsd: 0.5,
    cachedInputReadPer1mUsd: 0.01,
    cachedInputWritePer1mUsd: 0.125,
    cacheMinPrefixTokens: 4096,
    cacheLifetimeDescription: "5m sliding TTL (min 4,096 tokens on Haiku)",
    batchDiscountRate: 0.5,
    batchConditions: "Anthropic Message Batches API (24h window)",
    longContextThresholdTokens: 100000,
    longContextMultiplier: 5.0,
    pricingConditions:
      "Standard rate applies to <=100K input tokens; >100K triggers 5x tier ($0.50/$2.50).",
    sourceUrl: "https://www.anthropic.com/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "gemini-4-carbon": {
    modelSlug: "gemini-4-carbon",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 4.0,
    outputPer1mUsd: 20.0,
    cachedInputReadPer1mUsd: 0.2,
    cachedInputWritePer1mUsd: 4.0,
    cacheMinPrefixTokens: 4096,
    cacheLifetimeDescription: "60m explicit context cache TTL",
    batchDiscountRate: 0.5,
    batchConditions: "Google Gemini Batch API (24h turnaround)",
    pricingConditions: "Paid tier rate; includes thinking tokens as output.",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "gemini-4-hydrogen": {
    modelSlug: "gemini-4-hydrogen",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 1.5,
    outputPer1mUsd: 7.5,
    cachedInputReadPer1mUsd: 0.075,
    cachedInputWritePer1mUsd: 1.5,
    cacheMinPrefixTokens: 4096,
    cacheLifetimeDescription: "60m explicit context cache TTL",
    batchDiscountRate: 0.5,
    batchConditions: "Google Gemini Batch API (24h turnaround)",
    pricingConditions: "Paid tier rate across 1M context.",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "gemini-3.1-flash-lite": {
    modelSlug: "gemini-3.1-flash-lite",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 0.1,
    outputPer1mUsd: 0.4,
    cachedInputReadPer1mUsd: 0.025,
    cachedInputWritePer1mUsd: 0.1,
    cacheMinPrefixTokens: 2048,
    cacheLifetimeDescription: "60m explicit context cache TTL",
    batchDiscountRate: 0.5,
    batchConditions: "Google Gemini Batch API (24h turnaround)",
    pricingConditions: "Paid tier rate across 1M context.",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "mistral-large-4": {
    modelSlug: "mistral-large-4",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 1.36,
    outputPer1mUsd: 4.18,
    cachedInputReadPer1mUsd: 0.14,
    cachedInputWritePer1mUsd: 1.36,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "Ephemeral prefix cache (<5m window)",
    batchDiscountRate: 0.5,
    batchConditions: "Mistral Batch API (24h window)",
    pricingConditions: "Standard 1M context enterprise rate.",
    sourceUrl: "https://mistral.ai/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "mistral-small-latest": {
    modelSlug: "mistral-small-latest",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 0.15,
    outputPer1mUsd: 0.6,
    cachedInputReadPer1mUsd: 0.015,
    cachedInputWritePer1mUsd: 0.15,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "Ephemeral prefix cache (<5m window)",
    batchDiscountRate: 0.5,
    batchConditions: "Mistral Batch API (24h window)",
    pricingConditions: "Standard 256K context rate.",
    sourceUrl: "https://mistral.ai/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "ministral-3b-2512": {
    modelSlug: "ministral-3b-2512",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 0.1,
    outputPer1mUsd: 0.1,
    cachedInputReadPer1mUsd: 0.01,
    cachedInputWritePer1mUsd: 0.1,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "Ephemeral prefix cache (<5m window)",
    batchDiscountRate: 0.5,
    batchConditions: "Mistral Batch API (24h window)",
    pricingConditions: "Standard 256K edge model rate.",
    sourceUrl: "https://mistral.ai/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "deepseek-v4-pro": {
    modelSlug: "deepseek-v4-pro",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 1.32,
    outputPer1mUsd: 3.96,
    cachedInputReadPer1mUsd: 0.044,
    cachedInputWritePer1mUsd: 1.32,
    cacheMinPrefixTokens: 512,
    cacheLifetimeDescription: "Disk-backed KV cache (hours to days)",
    batchDiscountRate: 0.0,
    batchConditions: null,
    pricingConditions:
      "Peak UTC pricing (01:00–04:00 & 06:00–10:00 UTC weekdays); Off-Peak is 50% cheaper.",
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "deepseek-flash": {
    modelSlug: "deepseek-flash",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 0.3,
    outputPer1mUsd: 1.2,
    cachedInputReadPer1mUsd: 0.006,
    cachedInputWritePer1mUsd: 0.3,
    cacheMinPrefixTokens: 512,
    cacheLifetimeDescription: "Disk-backed KV cache (hours to days)",
    batchDiscountRate: 0.0,
    batchConditions: null,
    pricingConditions: "Peak UTC pricing; Off-Peak is 50% cheaper.",
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "deepseek-flash-offpeak": {
    modelSlug: "deepseek-flash-offpeak",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 0.15,
    outputPer1mUsd: 0.6,
    cachedInputReadPer1mUsd: 0.003,
    cachedInputWritePer1mUsd: 0.15,
    cacheMinPrefixTokens: 512,
    cacheLifetimeDescription: "Disk-backed KV cache (hours to days)",
    batchDiscountRate: 0.0,
    batchConditions: null,
    pricingConditions:
      "Applies strictly to Off-Peak UTC windows (outside 01:00–04:00 & 06:00–10:00 UTC weekdays).",
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "llama-3.3-70b-versatile": {
    modelSlug: "llama-3.3-70b-versatile",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 0.59,
    outputPer1mUsd: 0.79,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchDiscountRate: 0.0,
    batchConditions: null,
    pricingConditions: "On-demand GroqCloud LPU rate; no prefix cache discount.",
    sourceUrl: "https://groq.com/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "llama-4-maverick-17b-128e-instruct": {
    modelSlug: "llama-4-maverick-17b-128e-instruct",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 0.2,
    outputPer1mUsd: 0.6,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchDiscountRate: 0.0,
    batchConditions: null,
    pricingConditions: "On-demand GroqCloud LPU rate; no prefix cache discount.",
    sourceUrl: "https://groq.com/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
  "llama-3.1-8b-instant": {
    modelSlug: "llama-3.1-8b-instant",
    pricingVersion: PRICING_VERSION,
    availability: "available",
    inputPer1mUsd: 0.05,
    outputPer1mUsd: 0.08,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchDiscountRate: 0.0,
    batchConditions: null,
    pricingConditions: "On-demand GroqCloud LPU rate; no prefix cache discount.",
    sourceUrl: "https://groq.com/pricing",
    checkedOn: PRICING_SNAPSHOT_DATE,
  },
};

export interface ModelWithPricing {
  readonly model: CatalogModel;
  readonly pricing: ModelPricingEntry;
}

export interface EffectiveTokenRates {
  readonly inputPer1mUsd: number;
  readonly outputPer1mUsd: number;
  readonly cachedReadPer1mUsd: number | null;
  readonly cachedWritePer1mUsd: number | null;
  readonly conditionWarning: string | null;
}

export function resolveEffectiveRates(
  pricing: ModelPricingEntry,
  avgInputTokens: number,
  displayName: string,
): EffectiveTokenRates {
  if (
    pricing.longContextThresholdTokens !== undefined &&
    pricing.longContextMultiplier !== undefined &&
    avgInputTokens > pricing.longContextThresholdTokens
  ) {
    const mult = pricing.longContextMultiplier;
    return {
      inputPer1mUsd: pricing.inputPer1mUsd * mult,
      outputPer1mUsd: pricing.outputPer1mUsd * mult,
      cachedReadPer1mUsd:
        pricing.cachedInputReadPer1mUsd !== null
          ? pricing.cachedInputReadPer1mUsd * mult
          : null,
      cachedWritePer1mUsd:
        pricing.cachedInputWritePer1mUsd !== null
          ? pricing.cachedInputWritePer1mUsd * mult
          : null,
      conditionWarning: `${displayName} prompt exceeds ${pricing.longContextThresholdTokens.toLocaleString("en-US")} input tokens; ${mult}x long-context pricing tier applied.`,
    };
  }

  return {
    inputPer1mUsd: pricing.inputPer1mUsd,
    outputPer1mUsd: pricing.outputPer1mUsd,
    cachedReadPer1mUsd: pricing.cachedInputReadPer1mUsd,
    cachedWritePer1mUsd: pricing.cachedInputWritePer1mUsd,
    conditionWarning: null,
  };
}

export function getModelWithPricing(
  modelSlug: string,
  registry: Record<string, ModelPricingEntry> = MODEL_PRICING_REGISTRY,
  catalog: readonly CatalogModel[] = MODEL_CATALOGUE,
): ModelWithPricing | undefined {
  const model = catalog.find((m) => m.modelSlug === modelSlug);
  const pricing = registry[modelSlug];
  if (
    !model ||
    !pricing ||
    model.availability !== "available" ||
    pricing.availability !== "available"
  ) {
    return undefined;
  }
  return { model, pricing };
}

export function listAllModelsWithPricing(
  registry: Record<string, ModelPricingEntry> = MODEL_PRICING_REGISTRY,
  catalog: readonly CatalogModel[] = MODEL_CATALOGUE,
): ModelWithPricing[] {
  return catalog.flatMap((model) => {
    const pricing = registry[model.modelSlug];
    if (
      !pricing ||
      model.availability !== "available" ||
      pricing.availability !== "available"
    ) {
      return [];
    }
    return [{ model, pricing }];
  });
}
