import {
  getCatalogModel,
  MODEL_CATALOGUE,
  resolveCanonicalModelSlug,
} from "@/lib/catalog/models";
import {
  PRICING_EFFECTIVE_DATE,
  PRICING_VERIFIED_TIMESTAMP,
} from "@/lib/catalog/providers";
import type {
  PricingChangeLog,
  PricingModel,
  PricingSnapshot,
} from "@/lib/catalog/types";
import type { InferenceRegion } from "@/lib/schemas/workload-constants";

export const PRICING_SNAPSHOT_DATE = PRICING_EFFECTIVE_DATE;
export const PRICING_VERSION = "2026-12-20.v1";
export const PRICING_SNAPSHOT_ID = "snap_2026_12_20_v1";

export type ModelPricingEntry = PricingSnapshot;

function buildSnapshot(
  input: Omit<
    PricingSnapshot,
    | "snapshotId"
    | "pricingVersion"
    | "pricingUnit"
    | "currency"
    | "effectiveDate"
    | "lastVerifiedAt"
    | "checkedOn"
  > & {
    effectiveDate?: string;
    lastVerifiedAt?: string;
  },
): PricingSnapshot {
  const effectiveDate = input.effectiveDate ?? PRICING_EFFECTIVE_DATE;
  return {
    snapshotId: PRICING_SNAPSHOT_ID,
    pricingVersion: PRICING_VERSION,
    pricingUnit: "per_1m_tokens",
    currency: "USD",
    effectiveDate,
    checkedOn: effectiveDate,
    lastVerifiedAt: input.lastVerifiedAt ?? PRICING_VERIFIED_TIMESTAMP,
    ...input,
  };
}

export const MODEL_PRICING_REGISTRY: Record<string, PricingSnapshot> = {
  // OpenAI
  "gpt-6.3-astra": buildSnapshot({
    modelSlug: "gpt-6.3-astra",
    providerId: "openai",
    availability: "available",
    inputPer1mUsd: 8.0,
    outputPer1mUsd: 40.0,
    cachedInputReadPer1mUsd: 0.4,
    cachedInputWritePer1mUsd: 10.0,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "30m default TTL (1.25x write; 2.5x for 12h)",
    batchInputPer1mUsd: 4.0,
    batchOutputPer1mUsd: 20.0,
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    longContextThresholdTokens: 272000,
    longContextMultiplier: 2.0,
    longContextOutputMultiplier: 1.5,
    regionalMultipliers: {
      global: { label: "Global Standard", multiplier: 1.0, availability: "available", note: "Standard routing" },
      us: { label: "US Data Residency", multiplier: 1.1, availability: "available", note: "Approx. +10% regional processing" },
    },
    pricingConditions: "Standard <=272K context rate; >272K triggers 2x input/cached & 1.5x output; US residency adds ~10%.",
    sourceId: "src_openai_2026_12_20",
    sourceUrl: "https://openai.com/api/pricing/",
  }),
  "gpt-4o": buildSnapshot({
    modelSlug: "gpt-4o",
    providerId: "openai",
    availability: "deprecated",
    inputPer1mUsd: 2.5,
    outputPer1mUsd: 10.0,
    cachedInputReadPer1mUsd: 1.25,
    cachedInputWritePer1mUsd: 2.5,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5–10m inactivity TTL (automatic)",
    batchInputPer1mUsd: 1.25,
    batchOutputPer1mUsd: 5.0,
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    regionalMultipliers: {
      global: { label: "Global Standard", multiplier: 1.0, availability: "available", note: "Standard routing" },
      us: { label: "US Data Residency", multiplier: 1.1, availability: "available", note: "Approx. +10% regional processing" },
    },
    pricingConditions: "Deprecated Oct 14, 2026; OpenAI API shutdown scheduled Jan 14, 2027. Standard <=128K rate retained for auditing existing baselines.",
    sourceId: "src_openai_2026_12_20",
    sourceUrl: "https://openai.com/api/pricing/",
  }),
  "gpt-4.1": buildSnapshot({
    modelSlug: "gpt-4.1",
    providerId: "openai",
    availability: "deprecated",
    inputPer1mUsd: 2.0,
    outputPer1mUsd: 8.0,
    cachedInputReadPer1mUsd: 0.5,
    cachedInputWritePer1mUsd: 2.0,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5–10m inactivity TTL (automatic)",
    batchInputPer1mUsd: 1.0,
    batchOutputPer1mUsd: 4.0,
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    pricingConditions: "Deprecated Oct 14, 2026; OpenAI API shutdown scheduled Jan 14, 2027. Flat rate across 1M context retained for auditing existing baselines.",
    sourceId: "src_openai_2026_12_20",
    sourceUrl: "https://openai.com/api/pricing/",
  }),
  "gpt-6.2-sol": buildSnapshot({
    modelSlug: "gpt-6.2-sol",
    providerId: "openai",
    availability: "available",
    inputPer1mUsd: 2.0,
    outputPer1mUsd: 10.0,
    cachedInputReadPer1mUsd: 0.1,
    cachedInputWritePer1mUsd: 2.5,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "30m default TTL (1.25x write; 2.5x for 12h)",
    batchInputPer1mUsd: 1.0,
    batchOutputPer1mUsd: 5.0,
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    longContextThresholdTokens: 272000,
    longContextMultiplier: 2.0,
    longContextOutputMultiplier: 1.5,
    regionalMultipliers: {
      global: { label: "Global Standard", multiplier: 1.0, availability: "available", note: "Standard routing" },
      us: { label: "US Data Residency", multiplier: 1.1, availability: "available", note: "Approx. +10% regional processing" },
    },
    pricingConditions: "Standard <=272K context rate; >272K triggers 2x input/cached & 1.5x output.",
    sourceId: "src_openai_2026_12_20",
    sourceUrl: "https://openai.com/api/pricing/",
  }),
  "gpt-6.1-terra": buildSnapshot({
    modelSlug: "gpt-6.1-terra",
    providerId: "openai",
    availability: "available",
    inputPer1mUsd: 1.0,
    outputPer1mUsd: 5.0,
    cachedInputReadPer1mUsd: 0.05,
    cachedInputWritePer1mUsd: 1.25,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "30m default TTL (1.25x write; 2.5x for 12h)",
    batchInputPer1mUsd: 0.5,
    batchOutputPer1mUsd: 2.5,
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    longContextThresholdTokens: 272000,
    longContextMultiplier: 2.0,
    longContextOutputMultiplier: 1.5,
    pricingConditions: "Standard <=272K context rate; >272K triggers 2x input/cached & 1.5x output.",
    sourceId: "src_openai_2026_12_20",
    sourceUrl: "https://openai.com/api/pricing/",
  }),
  "gpt-4.1-mini": buildSnapshot({
    modelSlug: "gpt-4.1-mini",
    providerId: "openai",
    availability: "deprecated",
    inputPer1mUsd: 0.4,
    outputPer1mUsd: 1.6,
    cachedInputReadPer1mUsd: 0.1,
    cachedInputWritePer1mUsd: 0.4,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5–10m inactivity TTL (automatic)",
    batchInputPer1mUsd: 0.2,
    batchOutputPer1mUsd: 0.8,
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    pricingConditions: "Deprecated Oct 14, 2026; OpenAI API shutdown scheduled Jan 14, 2027. Flat rate across 1M context retained for auditing existing baselines.",
    sourceId: "src_openai_2026_12_20",
    sourceUrl: "https://openai.com/api/pricing/",
  }),
  "gpt-6-luna": buildSnapshot({
    modelSlug: "gpt-6-luna",
    providerId: "openai",
    availability: "available",
    inputPer1mUsd: 0.1,
    outputPer1mUsd: 0.5,
    cachedInputReadPer1mUsd: 0.01,
    cachedInputWritePer1mUsd: 0.125,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "30m default TTL (1.25x write; 2.5x for 12h)",
    batchInputPer1mUsd: 0.05,
    batchOutputPer1mUsd: 0.25,
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    longContextThresholdTokens: 272000,
    longContextMultiplier: 2.0,
    longContextOutputMultiplier: 1.5,
    pricingConditions: "Standard <=272K context rate; >272K triggers 2x input/cached & 1.5x output.",
    sourceId: "src_openai_2026_12_20",
    sourceUrl: "https://openai.com/api/pricing/",
  }),
  "gpt-4o-mini": buildSnapshot({
    modelSlug: "gpt-4o-mini",
    providerId: "openai",
    availability: "deprecated",
    inputPer1mUsd: 0.15,
    outputPer1mUsd: 0.6,
    cachedInputReadPer1mUsd: 0.075,
    cachedInputWritePer1mUsd: 0.15,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5–10m inactivity TTL (automatic)",
    batchInputPer1mUsd: 0.075,
    batchOutputPer1mUsd: 0.3,
    batchDiscountRate: 0.5,
    batchConditions: "24-hour asynchronous Batch API SLA",
    pricingConditions: "Deprecated Oct 14, 2026; OpenAI API shutdown scheduled Jan 14, 2027. Standard <=128K rate retained for auditing existing baselines.",
    sourceId: "src_openai_2026_12_20",
    sourceUrl: "https://openai.com/api/pricing/",
  }),

  // Anthropic
  "claude-opus-5-5": buildSnapshot({
    modelSlug: "claude-opus-5-5",
    providerId: "anthropic",
    availability: "available",
    inputPer1mUsd: 4.0,
    outputPer1mUsd: 20.0,
    cachedInputReadPer1mUsd: 0.2,
    cachedInputWritePer1mUsd: 5.0,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5m sliding TTL (1.25x write)",
    batchInputPer1mUsd: 2.0,
    batchOutputPer1mUsd: 10.0,
    batchDiscountRate: 0.5,
    batchConditions: "Anthropic Message Batches API (24h window)",
    regionalMultipliers: {
      global: { label: "Global Routing", multiplier: 1.0, availability: "available", note: "Standard multi-region rate" },
      us: { label: "US-Only Inference", multiplier: 1.1, availability: "available", note: "US inference zone adds 1.1x multiplier" },
    },
    pricingConditions: "Global routing baseline; US-only inference adds 1.1x.",
    sourceId: "src_anthropic_2026_12_20",
    sourceUrl: "https://www.anthropic.com/pricing",
  }),
  "claude-sonnet-5-5": buildSnapshot({
    modelSlug: "claude-sonnet-5-5",
    providerId: "anthropic",
    availability: "available",
    inputPer1mUsd: 2.0,
    outputPer1mUsd: 10.0,
    cachedInputReadPer1mUsd: 0.1,
    cachedInputWritePer1mUsd: 2.5,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "5m sliding TTL (1.25x write)",
    batchInputPer1mUsd: 1.0,
    batchOutputPer1mUsd: 5.0,
    batchDiscountRate: 0.5,
    batchConditions: "Anthropic Message Batches API (24h window)",
    regionalMultipliers: {
      global: { label: "Global Routing", multiplier: 1.0, availability: "available", note: "Standard multi-region rate" },
      us: { label: "US-Only Inference", multiplier: 1.1, availability: "available", note: "US inference zone adds 1.1x multiplier" },
    },
    pricingConditions: "Global routing baseline; US-only inference adds 1.1x.",
    sourceId: "src_anthropic_2026_12_20",
    sourceUrl: "https://www.anthropic.com/pricing",
  }),
  "claude-haiku-5-5": buildSnapshot({
    modelSlug: "claude-haiku-5-5",
    providerId: "anthropic",
    availability: "available",
    inputPer1mUsd: 0.1,
    outputPer1mUsd: 0.5,
    cachedInputReadPer1mUsd: 0.01,
    cachedInputWritePer1mUsd: 0.125,
    cacheMinPrefixTokens: 4096,
    cacheLifetimeDescription: "5m sliding TTL (min 4,096 tokens on Haiku)",
    batchInputPer1mUsd: 0.05,
    batchOutputPer1mUsd: 0.25,
    batchDiscountRate: 0.5,
    batchConditions: "Anthropic Message Batches API (24h window)",
    longContextThresholdTokens: 100000,
    longContextMultiplier: 5.0,
    regionalMultipliers: {
      global: { label: "Global Routing", multiplier: 1.0, availability: "available", note: "Standard multi-region rate" },
      us: { label: "US-Only Inference", multiplier: 1.1, availability: "available", note: "US inference zone adds 1.1x multiplier" },
    },
    pricingConditions:
      "Standard rate applies <=100K input tokens; >100K triggers 5x tier ($0.50/$2.50).",
    sourceId: "src_anthropic_2026_12_20",
    sourceUrl: "https://www.anthropic.com/pricing",
  }),

  // Google Gemini
  "gemini-4-carbon": buildSnapshot({
    modelSlug: "gemini-4-carbon",
    providerId: "google",
    availability: "available",
    inputPer1mUsd: 4.0,
    outputPer1mUsd: 20.0,
    cachedInputReadPer1mUsd: 0.2,
    cachedInputWritePer1mUsd: 4.0,
    cacheMinPrefixTokens: 4096,
    cacheLifetimeDescription: "60m explicit context cache TTL",
    batchInputPer1mUsd: 2.0,
    batchOutputPer1mUsd: 10.0,
    batchDiscountRate: 0.5,
    batchConditions: "Google Gemini Batch API (24h turnaround)",
    pricingConditions: "Paid tier rate; includes thinking tokens as output.",
    sourceId: "src_google_2026_12_20",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  }),
  "gemini-4-hydrogen": buildSnapshot({
    modelSlug: "gemini-4-hydrogen",
    providerId: "google",
    availability: "available",
    inputPer1mUsd: 1.5,
    outputPer1mUsd: 7.5,
    cachedInputReadPer1mUsd: 0.075,
    cachedInputWritePer1mUsd: 1.5,
    cacheMinPrefixTokens: 4096,
    cacheLifetimeDescription: "60m explicit context cache TTL",
    batchInputPer1mUsd: 0.75,
    batchOutputPer1mUsd: 3.75,
    batchDiscountRate: 0.5,
    batchConditions: "Google Gemini Batch API (24h turnaround)",
    pricingConditions: "Paid tier rate across 1M context.",
    sourceId: "src_google_2026_12_20",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  }),
  "gemini-3.1-flash-lite": buildSnapshot({
    modelSlug: "gemini-3.1-flash-lite",
    providerId: "google",
    availability: "available",
    inputPer1mUsd: 0.25,
    outputPer1mUsd: 1.5,
    cachedInputReadPer1mUsd: 0.025,
    cachedInputWritePer1mUsd: 0.25,
    cacheMinPrefixTokens: 2048,
    cacheLifetimeDescription: "60m explicit context cache TTL ($1.00/1M/hr storage)",
    batchInputPer1mUsd: 0.125,
    batchOutputPer1mUsd: 0.75,
    batchDiscountRate: 0.5,
    batchConditions: "Google Gemini Batch API (24h turnaround, 50% discount)",
    pricingConditions:
      "Paid tier text/image/video rate ($0.25/$1.50 incl. thinking output). Audio input is $0.50/1M ($0.05 cached read); explicit cache storage bills $1.00/1M tokens/hr separately.",
    sourceId: "src_google_2026_12_20",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  }),

  // AWS Bedrock
  "amazon-nova-premier": buildSnapshot({
    modelSlug: "amazon-nova-premier",
    providerId: "aws_bedrock",
    availability: "available",
    inputPer1mUsd: 2.5,
    outputPer1mUsd: 12.5,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchInputPer1mUsd: 1.25,
    batchOutputPer1mUsd: 6.25,
    batchDiscountRate: 0.5,
    batchConditions: "AWS Bedrock S3 Batch Inference (50% discount)",
    regionalMultipliers: {
      us: { label: "AWS US East / West", multiplier: 1.0, availability: "available", note: "Baseline US region pricing" },
      ap_south_1: { label: "AWS Mumbai (ap-south-1)", multiplier: 1.0, availability: "available", note: "Available via Cross-Region Inference Profiles; verify in-region quota" },
    },
    pricingConditions: "AWS Bedrock US East baseline; prompt cache pricing unverified and marked null.",
    sourceId: "src_aws_bedrock_2026_12_20",
    sourceUrl: "https://aws.amazon.com/bedrock/pricing/",
  }),
  "amazon-nova-pro": buildSnapshot({
    modelSlug: "amazon-nova-pro",
    providerId: "aws_bedrock",
    availability: "available",
    inputPer1mUsd: 0.8,
    outputPer1mUsd: 3.2,
    cachedInputReadPer1mUsd: 0.08,
    cachedInputWritePer1mUsd: 0.8,
    cacheMinPrefixTokens: 1000,
    cacheLifetimeDescription: "5m TTL, min 1,000 / max 20,000 tokens (up to 4 checkpoints); 90% read discount, zero write surcharge; incompatible with Batch",
    cacheIncompatibleWithBatch: true,
    batchInputPer1mUsd: 0.4,
    batchOutputPer1mUsd: 1.6,
    batchDiscountRate: 0.5,
    batchConditions: "AWS Bedrock S3 Batch Inference (50% discount; cannot stack with prompt caching)",
    regionalMultipliers: {
      us: { label: "AWS US East / West", multiplier: 1.0, availability: "available", note: "Baseline US pricing" },
      ap_south_1: { label: "AWS Mumbai (ap-south-1)", multiplier: 1.0, availability: "available", note: "Cross-Region Inference Profile routing; verify local account feature enablement" },
    },
    pricingConditions: "US East baseline; Nova prompt cache reads 90% off standard input (zero write fee, max 20K checkpoint).",
    sourceId: "src_aws_bedrock_2026_12_20",
    sourceUrl: "https://aws.amazon.com/bedrock/pricing/",
  }),
  "amazon-nova-lite": buildSnapshot({
    modelSlug: "amazon-nova-lite",
    providerId: "aws_bedrock",
    availability: "available",
    inputPer1mUsd: 0.06,
    outputPer1mUsd: 0.24,
    cachedInputReadPer1mUsd: 0.006,
    cachedInputWritePer1mUsd: 0.06,
    cacheMinPrefixTokens: 1000,
    cacheLifetimeDescription: "5m TTL, min 1,000 / max 20,000 tokens (up to 4 checkpoints); 90% read discount, zero write surcharge; incompatible with Batch",
    cacheIncompatibleWithBatch: true,
    batchInputPer1mUsd: 0.03,
    batchOutputPer1mUsd: 0.12,
    batchDiscountRate: 0.5,
    batchConditions: "AWS Bedrock S3 Batch Inference (50% discount; cannot stack with prompt caching)",
    pricingConditions: "AWS Bedrock US East baseline; 90% cache-read discount (cannot stack with Batch).",
    sourceId: "src_aws_bedrock_2026_12_20",
    sourceUrl: "https://aws.amazon.com/bedrock/pricing/",
  }),
  "amazon-nova-micro": buildSnapshot({
    modelSlug: "amazon-nova-micro",
    providerId: "aws_bedrock",
    availability: "available",
    inputPer1mUsd: 0.035,
    outputPer1mUsd: 0.14,
    cachedInputReadPer1mUsd: 0.0035,
    cachedInputWritePer1mUsd: 0.035,
    cacheMinPrefixTokens: 1000,
    cacheLifetimeDescription: "5m TTL, min 1,000 / max 20,000 tokens (up to 4 checkpoints); 90% read discount, zero write surcharge; incompatible with Batch",
    cacheIncompatibleWithBatch: true,
    batchInputPer1mUsd: 0.0175,
    batchOutputPer1mUsd: 0.07,
    batchDiscountRate: 0.5,
    batchConditions: "AWS Bedrock S3 Batch Inference (50% discount; cannot stack with prompt caching)",
    pricingConditions: "Text-only AWS Bedrock US East baseline ($0.000035/1K input); 90% cache-read discount.",
    sourceId: "src_aws_bedrock_2026_12_20",
    sourceUrl: "https://aws.amazon.com/bedrock/pricing/",
  }),
  "bedrock-llama-3.3-70b": buildSnapshot({
    modelSlug: "bedrock-llama-3.3-70b",
    providerId: "aws_bedrock",
    availability: "available",
    inputPer1mUsd: 0.72,
    outputPer1mUsd: 0.72,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchInputPer1mUsd: 0.36,
    batchOutputPer1mUsd: 0.36,
    batchDiscountRate: 0.5,
    batchConditions: "AWS Bedrock S3 Batch Inference (50% discount)",
    pricingConditions: "AWS Bedrock on-demand Llama 3.3 70B US East rate ($0.36/$0.36 via S3 Batch Inference).",
    sourceId: "src_aws_bedrock_2026_12_20",
    sourceUrl: "https://aws.amazon.com/bedrock/pricing/",
  }),

  // Mistral (Corrected Large 4 pricing: $0.70 / $2.10 verified 2026-12-17)
  "mistral-large-4": buildSnapshot({
    modelSlug: "mistral-large-4",
    providerId: "mistral",
    availability: "available",
    inputPer1mUsd: 0.7,
    outputPer1mUsd: 2.1,
    cachedInputReadPer1mUsd: 0.07,
    cachedInputWritePer1mUsd: 0.7,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "Ephemeral prefix cache (<5m window)",
    batchInputPer1mUsd: 0.35,
    batchOutputPer1mUsd: 1.05,
    batchDiscountRate: 0.5,
    batchConditions: "Mistral Batch API (24h window)",
    regionalMultipliers: {
      global: { label: "Global Standard", multiplier: 1.0, availability: "available", note: "Standard rate" },
      eu: { label: "EU Pinned Endpoint", multiplier: 1.1, availability: "available", note: "EU-specific endpoint adds ~10%" },
    },
    pricingConditions: "Verified official $0.70/$2.10 per 1M rates (EU-pinned +10%).",
    sourceId: "src_mistral_2026_12_20",
    sourceUrl: "https://mistral.ai/pricing",
  }),
  "mistral-small-latest": buildSnapshot({
    modelSlug: "mistral-small-latest",
    providerId: "mistral",
    availability: "available",
    inputPer1mUsd: 0.15,
    outputPer1mUsd: 0.6,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchInputPer1mUsd: 0.075,
    batchOutputPer1mUsd: 0.3,
    batchDiscountRate: 0.5,
    batchConditions: "Mistral Batch API (24h window)",
    pricingConditions: "Standard 256K context rate; cached input rate unlisted on official rate card.",
    sourceId: "src_mistral_2026_12_20",
    sourceUrl: "https://mistral.ai/pricing",
  }),
  "ministral-3b-2512": buildSnapshot({
    modelSlug: "ministral-3b-2512",
    providerId: "mistral",
    availability: "available",
    inputPer1mUsd: 0.1,
    outputPer1mUsd: 0.1,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchInputPer1mUsd: 0.05,
    batchOutputPer1mUsd: 0.05,
    batchDiscountRate: 0.5,
    batchConditions: "Mistral Batch API (24h window)",
    pricingConditions: "Standard 256K edge model rate; cached input rate unlisted on official rate card.",
    sourceId: "src_mistral_2026_12_20",
    sourceUrl: "https://mistral.ai/pricing",
  }),

  // DeepSeek (Peak + automatic 50% Off-Peak UTC window rates)
  "deepseek-v4-pro": buildSnapshot({
    modelSlug: "deepseek-v4-pro",
    providerId: "deepseek",
    availability: "available",
    inputPer1mUsd: 1.32,
    outputPer1mUsd: 3.96,
    cachedInputReadPer1mUsd: 0.044,
    cachedInputWritePer1mUsd: 1.32,
    cacheMinPrefixTokens: 512,
    cacheLifetimeDescription: "Disk-backed KV cache (hours to days)",
    batchInputPer1mUsd: null,
    batchOutputPer1mUsd: null,
    batchDiscountRate: 0,
    batchConditions: null,
    offPeakInputPer1mUsd: 0.66,
    offPeakOutputPer1mUsd: 1.98,
    offPeakCachedReadPer1mUsd: 0.022,
    offPeakScheduleNote: "50% Off-Peak UTC outside 01:00–04:00 & 06:00–10:00 UTC Mon–Fri",
    pricingConditions:
      "Peak UTC ($1.32/$3.96); Off-Peak UTC ($0.66/$1.98) automatically applies outside peak hours.",
    sourceId: "src_deepseek_2026_12_20",
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  }),
  "deepseek-flash": buildSnapshot({
    modelSlug: "deepseek-flash",
    providerId: "deepseek",
    availability: "available",
    inputPer1mUsd: 0.3,
    outputPer1mUsd: 1.2,
    cachedInputReadPer1mUsd: 0.006,
    cachedInputWritePer1mUsd: 0.3,
    cacheMinPrefixTokens: 512,
    cacheLifetimeDescription: "Disk-backed KV cache (hours to days)",
    batchInputPer1mUsd: null,
    batchOutputPer1mUsd: null,
    batchDiscountRate: 0,
    batchConditions: null,
    offPeakInputPer1mUsd: 0.15,
    offPeakOutputPer1mUsd: 0.6,
    offPeakCachedReadPer1mUsd: 0.003,
    offPeakScheduleNote: "50% Off-Peak UTC outside 01:00–04:00 & 06:00–10:00 UTC Mon–Fri",
    pricingConditions:
      "Peak UTC ($0.30/$1.20); Off-Peak UTC ($0.15/$0.60) models async night/weekend workloads.",
    sourceId: "src_deepseek_2026_12_20",
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  }),

  // Groq
  "llama-3.3-70b-versatile": buildSnapshot({
    modelSlug: "llama-3.3-70b-versatile",
    providerId: "groq",
    availability: "available",
    inputPer1mUsd: 0.59,
    outputPer1mUsd: 0.79,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchInputPer1mUsd: null,
    batchOutputPer1mUsd: null,
    batchDiscountRate: 0,
    batchConditions: null,
    pricingConditions:
      "Standard reference rate ($0.59/$0.79). Production SLA/dedicated capacity on GroqCloud requires Enterprise / Contact Sales terms; caching/batch omitted conservatively.",
    sourceId: "src_groq_2026_12_20",
    sourceUrl: "https://groq.com/pricing",
  }),
  "llama-4-maverick-17b-128e-instruct": buildSnapshot({
    modelSlug: "llama-4-maverick-17b-128e-instruct",
    providerId: "groq",
    availability: "available",
    inputPer1mUsd: 0.2,
    outputPer1mUsd: 0.6,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchInputPer1mUsd: null,
    batchOutputPer1mUsd: null,
    batchDiscountRate: 0,
    batchConditions: null,
    pricingConditions:
      "Standard reference rate ($0.20/$0.60). Production SLA/dedicated capacity on GroqCloud requires Enterprise / Contact Sales terms; verify console plan availability.",
    sourceId: "src_groq_2026_12_20",
    sourceUrl: "https://groq.com/pricing",
  }),
  "llama-3.1-8b-instant": buildSnapshot({
    modelSlug: "llama-3.1-8b-instant",
    providerId: "groq",
    availability: "available",
    inputPer1mUsd: 0.05,
    outputPer1mUsd: 0.08,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchInputPer1mUsd: null,
    batchOutputPer1mUsd: null,
    batchDiscountRate: 0,
    batchConditions: null,
    pricingConditions:
      "Standard reference rate ($0.20/$0.60). Production SLA/dedicated capacity on GroqCloud requires Enterprise / Contact Sales terms; verify console plan availability.",
    sourceId: "src_groq_2026_12_20",
    sourceUrl: "https://groq.com/pricing",
  }),

  // Together AI
  "together-deepseek-v4-pro": buildSnapshot({
    modelSlug: "together-deepseek-v4-pro",
    providerId: "together_ai",
    availability: "available",
    inputPer1mUsd: 1.32,
    outputPer1mUsd: 3.96,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchInputPer1mUsd: 0.66,
    batchOutputPer1mUsd: 1.98,
    batchDiscountRate: 0.5,
    batchConditions: "Together AI 24h JSONL Batch API (up to 50% discount on eligible models only — verify in dashboard)",
    pricingConditions: "Serverless US-hosted DeepSeek V4 Pro rate on Together AI.",
    sourceId: "src_together_ai_2026_12_20",
    sourceUrl: "https://www.together.ai/pricing",
  }),
  "together-llama-3.3-70b": buildSnapshot({
    modelSlug: "together-llama-3.3-70b",
    providerId: "together_ai",
    availability: "available",
    inputPer1mUsd: 0.88,
    outputPer1mUsd: 0.88,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchInputPer1mUsd: 0.44,
    batchOutputPer1mUsd: 0.44,
    batchDiscountRate: 0.5,
    batchConditions: "Together AI 24h JSONL Batch API (up to 50% discount on eligible models only — verify in dashboard)",
    pricingConditions: "Together AI serverless Llama 3.3 70B rate.",
    sourceId: "src_together_ai_2026_12_20",
    sourceUrl: "https://www.together.ai/pricing",
  }),
  "together-deepseek-flash": buildSnapshot({
    modelSlug: "together-deepseek-flash",
    providerId: "together_ai",
    availability: "available",
    inputPer1mUsd: 0.14,
    outputPer1mUsd: 0.28,
    cachedInputReadPer1mUsd: 0.03,
    cachedInputWritePer1mUsd: 0.14,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "Best-effort shared fleet prefix cache",
    batchInputPer1mUsd: 0.07,
    batchOutputPer1mUsd: 0.14,
    batchDiscountRate: 0.5,
    batchConditions: "Together AI 24h JSONL Batch API (up to 50% discount on eligible models only — verify in dashboard)",
    pricingConditions: "Together AI DeepSeek-V4-Flash-0731 ($0.14/$0.28); newer V4.1-Flash lists ~$0.30/$1.20 ($0.006 cached) — verify pinned model ID.",
    sourceId: "src_together_ai_2026_12_20",
    sourceUrl: "https://www.together.ai/pricing",
  }),
  "together-llama-3.1-8b": buildSnapshot({
    modelSlug: "together-llama-3.1-8b",
    providerId: "together_ai",
    availability: "available",
    inputPer1mUsd: 0.18,
    outputPer1mUsd: 0.18,
    cachedInputReadPer1mUsd: null,
    cachedInputWritePer1mUsd: null,
    cacheMinPrefixTokens: null,
    cacheLifetimeDescription: null,
    batchInputPer1mUsd: 0.09,
    batchOutputPer1mUsd: 0.09,
    batchDiscountRate: 0.5,
    batchConditions: "Together AI 24h JSONL Batch API (up to 50% discount on eligible models only — verify in dashboard)",
    pricingConditions: "Together AI serverless Llama 3.1 8B Turbo rate.",
    sourceId: "src_together_ai_2026_12_20",
    sourceUrl: "https://www.together.ai/pricing",
  }),

  // Fireworks AI
  "fireworks-kimi-k3.1-pro": buildSnapshot({
    modelSlug: "fireworks-kimi-k3.1-pro",
    providerId: "fireworks_ai",
    availability: "available",
    inputPer1mUsd: 2.0,
    outputPer1mUsd: 10.0,
    cachedInputReadPer1mUsd: 0.2,
    cachedInputWritePer1mUsd: 2.0,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "Prompt cache hits without write surcharge",
    batchInputPer1mUsd: 1.0,
    batchOutputPer1mUsd: 5.0,
    batchDiscountRate: 0.5,
    batchConditions: "Fireworks Spot / Async Mode (50% discount, best-effort Tier 3+)",
    regionalMultipliers: {
      global: { label: "Standard Serverless", multiplier: 1.0, availability: "available", note: "Standard routing" },
      us: { label: "US Geo-Pinned", multiplier: 1.25, availability: "available", note: "US geo-pinning applies ~1.25x multiplier" },
    },
    pricingConditions: "Fireworks standard serverless rate; Spot saves 50%, US geo-pinning adds 1.25x.",
    sourceId: "src_fireworks_ai_2026_12_20",
    sourceUrl: "https://fireworks.ai/pricing",
  }),
  "fireworks-glm-5.3": buildSnapshot({
    modelSlug: "fireworks-glm-5.3",
    providerId: "fireworks_ai",
    availability: "available",
    inputPer1mUsd: 1.4,
    outputPer1mUsd: 4.4,
    cachedInputReadPer1mUsd: 0.26,
    cachedInputWritePer1mUsd: 1.4,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "Prompt cache hits without write surcharge",
    batchInputPer1mUsd: 0.7,
    batchOutputPer1mUsd: 2.2,
    batchDiscountRate: 0.5,
    batchConditions: "Fireworks Spot / Async Mode (50% discount)",
    regionalMultipliers: {
      global: { label: "Standard Serverless", multiplier: 1.0, availability: "available", note: "Standard routing" },
      us: { label: "US Geo-Pinned", multiplier: 1.25, availability: "available", note: "US geo-pinning applies ~1.25x multiplier" },
    },
    pricingConditions: "Fireworks serverless GLM-5.3 rate.",
    sourceId: "src_fireworks_ai_2026_12_20",
    sourceUrl: "https://fireworks.ai/pricing",
  }),
  "fireworks-deepseek-v4.1-flash": buildSnapshot({
    modelSlug: "fireworks-deepseek-v4.1-flash",
    providerId: "fireworks_ai",
    availability: "available",
    inputPer1mUsd: 0.3,
    outputPer1mUsd: 1.2,
    cachedInputReadPer1mUsd: 0.006,
    cachedInputWritePer1mUsd: 0.3,
    cacheMinPrefixTokens: 512,
    cacheLifetimeDescription: "Prompt cache hits ($0.006/1M, zero write fee)",
    batchInputPer1mUsd: 0.15,
    batchOutputPer1mUsd: 0.6,
    batchDiscountRate: 0.5,
    batchConditions: "Fireworks Spot / Async Mode (50% discount)",
    regionalMultipliers: {
      global: { label: "Standard Serverless", multiplier: 1.0, availability: "available", note: "Standard routing" },
      us: { label: "US Geo-Pinned", multiplier: 1.25, availability: "available", note: "US geo-pinning applies ~1.25x multiplier" },
    },
    pricingConditions: "Fireworks serverless DeepSeek V4.1 Flash rate ($0.30/$1.20; $0.006 cached).",
    sourceId: "src_fireworks_ai_2026_12_20",
    sourceUrl: "https://fireworks.ai/pricing",
  }),
  "fireworks-glm-5.3-flash": buildSnapshot({
    modelSlug: "fireworks-glm-5.3-flash",
    providerId: "fireworks_ai",
    availability: "available",
    inputPer1mUsd: 0.15,
    outputPer1mUsd: 0.5,
    cachedInputReadPer1mUsd: 0.03,
    cachedInputWritePer1mUsd: 0.15,
    cacheMinPrefixTokens: 1024,
    cacheLifetimeDescription: "Prompt cache hits ($0.03/1M standard; $0.015 Spot/Batch)",
    batchInputPer1mUsd: 0.075,
    batchOutputPer1mUsd: 0.25,
    batchDiscountRate: 0.5,
    batchConditions: "Fireworks Spot / Async Mode (50% discount)",
    pricingConditions: "Fireworks GLM-5.3 Flash ($0.15/$0.50; $0.03 cached read; Spot/Batch 50% off).",
    sourceId: "src_fireworks_ai_2026_12_20",
    sourceUrl: "https://fireworks.ai/pricing",
  }),
};

export const INITIAL_PRICING_CHANGE_LOGS: readonly PricingChangeLog[] = [
  {
    changeId: "chg_2026_12_20_openai_legacy_deprecated",
    snapshotId: PRICING_SNAPSHOT_ID,
    previousSnapshotId: "snap_2026_12_19_v1",
    modelSlug: "gpt-4o",
    providerId: "openai",
    changeType: "availability_updated",
    fieldChanged: "availability",
    previousValue: "available",
    newValue: "deprecated",
    effectiveDate: PRICING_EFFECTIVE_DATE,
    recordedAt: PRICING_VERIFIED_TIMESTAMP,
    sourceUrl: "https://platform.openai.com/docs/deprecations",
    reason:
      "OpenAI deprecated GPT-4o, GPT-4o mini, GPT-4.1, and GPT-4.1 mini on Oct 14, 2026 (API shutdown Jan 14, 2027); retained for baseline audits only and excluded from active recommendations.",
  },
  {
    changeId: "chg_2026_12_20_openai_long_ctx_output",
    snapshotId: PRICING_SNAPSHOT_ID,
    previousSnapshotId: "snap_2026_12_19_v1",
    modelSlug: "gpt-6.3-astra",
    providerId: "openai",
    changeType: "price_updated",
    fieldChanged: "longContextOutputMultiplier",
    previousValue: "2.0",
    newValue: "1.5",
    effectiveDate: PRICING_EFFECTIVE_DATE,
    recordedAt: PRICING_VERIFIED_TIMESTAMP,
    sourceUrl: "https://openai.com/api/pricing/",
    reason:
      "Corrected >272K context multiplier across GPT-6 series to 2x input/cached and 1.5x output; updated cache TTL to 30m default (1.25x write; 2.5x 12h).",
  },
  {
    changeId: "chg_2026_12_20_bedrock_llama_batch",
    snapshotId: PRICING_SNAPSHOT_ID,
    previousSnapshotId: "snap_2026_12_19_v1",
    modelSlug: "bedrock-llama-3.3-70b",
    providerId: "aws_bedrock",
    changeType: "price_updated",
    fieldChanged: "batchInputPer1mUsd",
    previousValue: "null",
    newValue: "0.36",
    effectiveDate: PRICING_EFFECTIVE_DATE,
    recordedAt: PRICING_VERIFIED_TIMESTAMP,
    sourceUrl: "https://aws.amazon.com/bedrock/pricing/",
    reason:
      "Enabled verified 50% AWS Bedrock S3 Batch Inference ($0.36/$0.36 per 1M) for Meta Llama 3.3 70B.",
  },
  {
    changeId: "chg_2026_12_20_nova_cache_90pct",
    snapshotId: PRICING_SNAPSHOT_ID,
    previousSnapshotId: "snap_2026_12_19_v1",
    modelSlug: "amazon-nova-pro",
    providerId: "aws_bedrock",
    changeType: "price_updated",
    fieldChanged: "cachedInputReadPer1mUsd",
    previousValue: "0.20",
    newValue: "0.08",
    effectiveDate: PRICING_EFFECTIVE_DATE,
    recordedAt: PRICING_VERIFIED_TIMESTAMP,
    sourceUrl: "https://aws.amazon.com/bedrock/pricing/",
    reason:
      "Updated Amazon Nova Pro/Lite/Micro prompt caching to verified 90% cache-read discount (min 1,000 / max 20,000 tokens, 5m TTL, zero write fee, incompatible with Batch).",
  },
  {
    changeId: "chg_2026_12_20_mistral_small_cache_unlisted",
    snapshotId: PRICING_SNAPSHOT_ID,
    previousSnapshotId: "snap_2026_12_19_v1",
    modelSlug: "mistral-small-latest",
    providerId: "mistral",
    changeType: "price_updated",
    fieldChanged: "cachedInputReadPer1mUsd",
    previousValue: "0.015",
    newValue: "null",
    effectiveDate: PRICING_EFFECTIVE_DATE,
    recordedAt: PRICING_VERIFIED_TIMESTAMP,
    sourceUrl: "https://mistral.ai/pricing",
    reason:
      "Removed unlisted cached input rates for Mistral Small 4 and Ministral 3 3B so caching savings are not fabricated.",
  },
  {
    changeId: "chg_2026_12_20_fireworks_glm_flash_cache",
    snapshotId: PRICING_SNAPSHOT_ID,
    previousSnapshotId: "snap_2026_12_19_v1",
    modelSlug: "fireworks-glm-5.3-flash",
    providerId: "fireworks_ai",
    changeType: "price_updated",
    fieldChanged: "cachedInputReadPer1mUsd",
    previousValue: "null",
    newValue: "0.03",
    effectiveDate: PRICING_EFFECTIVE_DATE,
    recordedAt: PRICING_VERIFIED_TIMESTAMP,
    sourceUrl: "https://fireworks.ai/pricing",
    reason:
      "Added verified Fireworks AI GLM-5.3 Flash cached input rate ($0.03/1M standard; $0.015 Spot/Batch).",
  },
  {
    changeId: "chg_2026_12_19_gemini_flash_lite_input",
    snapshotId: "snap_2026_12_19_v1",
    previousSnapshotId: "snap_2026_12_17_v1",
    modelSlug: "gemini-3.1-flash-lite",
    providerId: "google",
    changeType: "price_updated",
    fieldChanged: "inputPer1mUsd",
    previousValue: "0.10",
    newValue: "0.25",
    effectiveDate: "2026-12-19",
    recordedAt: "2026-12-19T06:00:00Z",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    reason:
      "Corrected Gemini 3.1 Flash-Lite paid-tier text/image/video input rate from legacy Flash-Lite $0.10 to verified $0.25/1M.",
  },
  {
    changeId: "chg_2026_12_19_gemini_flash_lite_output",
    snapshotId: "snap_2026_12_19_v1",
    previousSnapshotId: "snap_2026_12_17_v1",
    modelSlug: "gemini-3.1-flash-lite",
    providerId: "google",
    changeType: "price_updated",
    fieldChanged: "outputPer1mUsd",
    previousValue: "0.40",
    newValue: "1.50",
    effectiveDate: "2026-12-19",
    recordedAt: "2026-12-19T06:00:00Z",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    reason:
      "Corrected Gemini 3.1 Flash-Lite paid-tier output rate (incl. thinking tokens) from legacy $0.40 to verified $1.50/1M (batch $0.125/$0.75).",
  },
  {
    changeId: "chg_2026_12_17_mistral_large_4_input",
    snapshotId: "snap_2026_12_17_v1",
    previousSnapshotId: "snap_2026_12_16_v1",
    modelSlug: "mistral-large-4",
    providerId: "mistral",
    changeType: "price_updated",
    fieldChanged: "inputPer1mUsd",
    previousValue: "1.36",
    newValue: "0.70",
    effectiveDate: "2026-12-17",
    recordedAt: "2026-12-17T05:00:00Z",
    sourceUrl: "https://mistral.ai/pricing",
    reason: "Re-verified Mistral AI official API pricing on 2026-12-17 ($0.70/$2.10/$0.07 cached).",
  },
  {
    changeId: "chg_2026_12_17_mistral_large_4_output",
    snapshotId: "snap_2026_12_17_v1",
    previousSnapshotId: "snap_2026_12_16_v1",
    modelSlug: "mistral-large-4",
    providerId: "mistral",
    changeType: "price_updated",
    fieldChanged: "outputPer1mUsd",
    previousValue: "4.18",
    newValue: "2.10",
    effectiveDate: "2026-12-17",
    recordedAt: "2026-12-17T05:00:00Z",
    sourceUrl: "https://mistral.ai/pricing",
    reason: "Re-verified Mistral AI official API pricing on 2026-12-17.",
  },
  {
    changeId: "chg_2026_12_17_aws_bedrock_added",
    snapshotId: "snap_2026_12_17_v1",
    previousSnapshotId: "snap_2026_12_16_v1",
    modelSlug: "amazon-nova-pro",
    providerId: "aws_bedrock",
    changeType: "added",
    fieldChanged: "catalog_provider",
    previousValue: null,
    newValue: "AWS Bedrock (Nova Premier/Pro/Lite/Micro + Llama 3.3 70B)",
    effectiveDate: "2026-12-17",
    recordedAt: "2026-12-17T05:00:00Z",
    sourceUrl: "https://aws.amazon.com/bedrock/pricing/",
    reason: "Added verified AWS Bedrock serverless, S3 Batch, and prompt cache pricing.",
  },
  {
    changeId: "chg_2026_12_17_together_fireworks_added",
    snapshotId: "snap_2026_12_17_v1",
    previousSnapshotId: "snap_2026_12_16_v1",
    modelSlug: "together-deepseek-flash",
    providerId: "together_ai",
    changeType: "added",
    fieldChanged: "catalog_provider",
    previousValue: null,
    newValue: "Together AI + Fireworks AI",
    effectiveDate: "2026-12-17",
    recordedAt: "2026-12-17T05:00:00Z",
    sourceUrl: "https://www.together.ai/pricing",
    reason: "Added verified Together AI 24h Batch & Fireworks AI Spot pricing catalogs.",
  },
];

export interface ModelWithPricing {
  readonly model: PricingModel;
  readonly pricing: PricingSnapshot;
}

export interface EffectiveTokenRates {
  readonly inputPer1mUsd: number;
  readonly outputPer1mUsd: number;
  readonly cachedReadPer1mUsd: number | null;
  readonly cachedWritePer1mUsd: number | null;
  readonly conditionWarning: string | null;
}

export function resolveEffectiveRates(
  pricing: PricingSnapshot,
  avgInputTokens: number,
  displayName: string,
  options?: {
    region?: InferenceRegion;
    offPeakShare?: number;
  },
): EffectiveTokenRates {
  if (pricing.inputPer1mUsd === null || pricing.outputPer1mUsd === null) {
    throw new Error(`Pricing for ${displayName} is unavailable.`);
  }

  let inputRate = pricing.inputPer1mUsd;
  let outputRate = pricing.outputPer1mUsd;
  let cachedReadRate = pricing.cachedInputReadPer1mUsd;
  let cachedWriteRate = pricing.cachedInputWritePer1mUsd;
  const notes: string[] = [];

  // Long-context surcharge (e.g., Anthropic Haiku 5x >100K; OpenAI GPT-6 2x in / 1.5x out >272K)
  if (
    pricing.longContextThresholdTokens !== undefined &&
    pricing.longContextMultiplier !== undefined &&
    avgInputTokens > pricing.longContextThresholdTokens
  ) {
    const inputMult = pricing.longContextMultiplier;
    const outputMult = pricing.longContextOutputMultiplier ?? inputMult;
    inputRate *= inputMult;
    outputRate *= outputMult;
    cachedReadRate = cachedReadRate !== null ? cachedReadRate * inputMult : null;
    cachedWriteRate = cachedWriteRate !== null ? cachedWriteRate * inputMult : null;
    notes.push(
      outputMult !== inputMult
        ? `${displayName} prompt exceeds ${pricing.longContextThresholdTokens.toLocaleString("en-US")} input tokens; ${inputMult}x input/cached and ${outputMult}x output long-context tier applied.`
        : `${displayName} prompt exceeds ${pricing.longContextThresholdTokens.toLocaleString("en-US")} input tokens; ${inputMult}x long-context pricing tier applied.`,
    );
  }

  // Regional multiplier handling (e.g., US data residency, EU pinned, AWS Mumbai)
  if (options?.region && options.region !== "global" && pricing.regionalMultipliers) {
    const rule = pricing.regionalMultipliers[options.region];
    if (rule && rule.availability === "available" && rule.multiplier && rule.multiplier !== 1) {
      inputRate *= rule.multiplier;
      outputRate *= rule.multiplier;
      cachedReadRate = cachedReadRate !== null ? cachedReadRate * rule.multiplier : null;
      cachedWriteRate = cachedWriteRate !== null ? cachedWriteRate * rule.multiplier : null;
      notes.push(`${displayName} ${rule.label}: ${rule.multiplier}x multiplier (${rule.note}).`);
    }
  }

  // Time-window pricing mix (e.g., DeepSeek Off-Peak UTC)
  const offPeakShare = Math.min(1, Math.max(0, options?.offPeakShare ?? 0));
  if (
    offPeakShare > 0 &&
    pricing.offPeakInputPer1mUsd !== null &&
    pricing.offPeakInputPer1mUsd !== undefined &&
    pricing.offPeakOutputPer1mUsd !== null &&
    pricing.offPeakOutputPer1mUsd !== undefined
  ) {
    const peakShare = 1 - offPeakShare;
    const regionMult =
      options?.region &&
      options.region !== "global" &&
      pricing.regionalMultipliers?.[options.region]?.multiplier
        ? (pricing.regionalMultipliers[options.region]!.multiplier ?? 1)
        : 1;
    inputRate =
      peakShare * inputRate +
      offPeakShare * pricing.offPeakInputPer1mUsd * regionMult;
    outputRate =
      peakShare * outputRate +
      offPeakShare * pricing.offPeakOutputPer1mUsd * regionMult;
    if (
      cachedReadRate !== null &&
      pricing.offPeakCachedReadPer1mUsd !== null &&
      pricing.offPeakCachedReadPer1mUsd !== undefined
    ) {
      cachedReadRate =
        peakShare * cachedReadRate +
        offPeakShare * pricing.offPeakCachedReadPer1mUsd * regionMult;
    }
    notes.push(
      `${displayName} blends ${Math.round(offPeakShare * 100)}% Off-Peak UTC window rates (${pricing.offPeakScheduleNote ?? "scheduled off-peak discount"}).`,
    );
  }

  return {
    inputPer1mUsd: inputRate,
    outputPer1mUsd: outputRate,
    cachedReadPer1mUsd: cachedReadRate,
    cachedWritePer1mUsd: cachedWriteRate,
    conditionWarning: notes.length > 0 ? notes.join(" ") : null,
  };
}

export function isPricingAvailable(
  model: PricingModel | undefined,
  pricing: PricingSnapshot | undefined,
  options?: { allowDeprecated?: boolean },
): boolean {
  if (!model || !pricing) return false;
  const allowDeprecated = options?.allowDeprecated ?? false;
  const validModel =
    model.availability === "available" ||
    (allowDeprecated && model.availability === "deprecated");
  const validPricing =
    pricing.availability === "available" ||
    (allowDeprecated && pricing.availability === "deprecated");
  if (!validModel || !validPricing) {
    return false;
  }
  return pricing.inputPer1mUsd !== null && pricing.outputPer1mUsd !== null;
}

export function getModelWithPricing(
  modelSlug: string,
  registry: Record<string, PricingSnapshot> = MODEL_PRICING_REGISTRY,
  catalog: readonly PricingModel[] = MODEL_CATALOGUE,
  options?: { allowDeprecated?: boolean },
): ModelWithPricing | undefined {
  const canonicalSlug = resolveCanonicalModelSlug(modelSlug);
  const model =
    catalog.find((m) => m.modelSlug === canonicalSlug) ??
    getCatalogModel(canonicalSlug);
  const pricing = registry[canonicalSlug];
  // Default allowDeprecated: true so users can still audit active bills on deprecated models
  // (e.g. GPT-4o shutting down Jan 14, 2027); listAllModelsWithPricing/eligibility exclude them.
  const allowDeprecated = options?.allowDeprecated ?? true;
  if (!model || !pricing || !isPricingAvailable(model, pricing, { allowDeprecated })) {
    return undefined;
  }
  return { model, pricing };
}

export function listAllModelsWithPricing(
  registry: Record<string, PricingSnapshot> = MODEL_PRICING_REGISTRY,
  catalog: readonly PricingModel[] = MODEL_CATALOGUE,
): ModelWithPricing[] {
  return catalog.flatMap((model) => {
    const pricing = registry[model.modelSlug];
    if (!pricing || !isPricingAvailable(model, pricing)) {
      return [];
    }
    return [{ model, pricing }];
  });
}
