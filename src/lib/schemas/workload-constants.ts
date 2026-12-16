export const PROVIDER_VALUES = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
] as const;

export type ProviderId = (typeof PROVIDER_VALUES)[number];

export const TASK_TYPE_VALUES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
] as const;

export type TaskType = (typeof TASK_TYPE_VALUES)[number];

export const QUALITY_REQUIREMENT_VALUES = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENT_VALUES)[number];

export const QUALITY_TIER_VALUES = [
  "frontier",
  "strong",
  "efficient",
] as const;

export type QualityTier = (typeof QUALITY_TIER_VALUES)[number];

export const MODEL_TIER_CLASS_VALUES = [
  "flagship",
  "mid_tier",
  "smallest",
] as const;

export type ModelTierClass = (typeof MODEL_TIER_CLASS_VALUES)[number];

export const FIELD_PROVENANCE_VALUES = [
  "explicit",
  "inferred",
  "missing",
] as const;

export type FieldProvenanceStatus = (typeof FIELD_PROVENANCE_VALUES)[number];

export const WORKLOAD_PROVENANCE_FIELDS = [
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
] as const;

export type WorkloadProvenanceField =
  (typeof WORKLOAD_PROVENANCE_FIELDS)[number];

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google (Gemini)",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq (Llama)",
};

export const PROVIDER_DESCRIPTIONS: Record<
  ProviderId,
  { readonly shortTag: string; readonly summary: string }
> = {
  openai: {
    shortTag: "GPT-6 / GPT-4 Series",
    summary: "Proprietary frontier, Sol mid-tier & Luna/mini compact models with Batch & Caching.",
  },
  anthropic: {
    shortTag: "Claude 5.5 Family",
    summary: "Opus, Sonnet & Haiku with 1M context, prompt caching & 50% Message Batches.",
  },
  google: {
    shortTag: "Gemini 4 & Flash-Lite",
    summary: "Carbon flagship, Hydrogen everyday workhorse & Flash-Lite high-volume tier.",
  },
  mistral: {
    shortTag: "Large 4, Small 4 & Ministral",
    summary: "European enterprise models with prompt caching & 50% async batching.",
  },
  deepseek: {
    shortTag: "DeepSeek V4 & Flash",
    summary: "Cost-efficient MoE models with aggressive KV cache hits & Off-Peak UTC windows.",
  },
  groq: {
    shortTag: "Hosted Open-Weight Llama",
    summary: "Ultra-fast LPU-hosted Llama 3.3 70B, Llama 4 Maverick 17B & Llama 3.1 8B.",
  },
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat / Assistant",
  classification_extraction: "Classification / Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG / Q&A",
  agentic_multi_step: "Agentic / Multi-step",
};

export const QUALITY_REQUIREMENT_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest_that_works: "Cheapest that works",
};

export const QUALITY_REQUIREMENT_DESCRIPTIONS: Record<
  QualityRequirement,
  string
> = {
  must_stay_frontier:
    "Restrict recommendations strictly to frontier-ranked models for critical reasoning.",
  good_enough:
    "Accept strong mid-tier models (and efficient tiers for structured extraction/summaries).",
  cheapest_that_works:
    "Prioritize lowest cost among benchmark-verified models capable of handling the task.",
};

export const TASK_TOKEN_BASELINES: Record<
  TaskType,
  {
    readonly avgInputTokens: number;
    readonly avgOutputTokens: number;
    readonly repeatedPrefixShare: number;
    readonly batchEligibleShare: number;
  }
> = {
  chat: {
    avgInputTokens: 1200,
    avgOutputTokens: 350,
    repeatedPrefixShare: 0.4,
    batchEligibleShare: 0,
  },
  classification_extraction: {
    avgInputTokens: 500,
    avgOutputTokens: 80,
    repeatedPrefixShare: 0.35,
    batchEligibleShare: 0.5,
  },
  summarisation: {
    avgInputTokens: 2500,
    avgOutputTokens: 400,
    repeatedPrefixShare: 0.25,
    batchEligibleShare: 0.5,
  },
  code_generation: {
    avgInputTokens: 2000,
    avgOutputTokens: 600,
    repeatedPrefixShare: 0.45,
    batchEligibleShare: 0,
  },
  rag_qa: {
    avgInputTokens: 3000,
    avgOutputTokens: 450,
    repeatedPrefixShare: 0.5,
    batchEligibleShare: 0,
  },
  agentic_multi_step: {
    avgInputTokens: 4000,
    avgOutputTokens: 900,
    repeatedPrefixShare: 0.55,
    batchEligibleShare: 0,
  },
};
