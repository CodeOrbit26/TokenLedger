export const PROVIDER_VALUES = [
  "openai",
  "anthropic",
  "google",
  "aws_bedrock",
  "mistral",
  "deepseek",
  "groq",
  "together_ai",
  "fireworks_ai",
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
  "unverified",
] as const;

export type QualityTier = (typeof QUALITY_TIER_VALUES)[number];

export const MODEL_TIER_CLASS_VALUES = [
  "flagship",
  "mid_tier",
  "smallest",
] as const;

export type ModelTierClass = (typeof MODEL_TIER_CLASS_VALUES)[number];

export const MODALITY_VALUES = [
  "text",
  "image",
  "audio",
  "video",
  "document",
] as const;

export type ModelModality = (typeof MODALITY_VALUES)[number];

export const CURRENCY_VALUES = ["USD", "EUR", "GBP", "INR"] as const;
export type SupportedCurrency = (typeof CURRENCY_VALUES)[number];

export const REGION_VALUES = ["global", "us", "eu", "ap_south_1"] as const;
export type InferenceRegion = (typeof REGION_VALUES)[number];

export const RANKING_OBJECTIVE_VALUES = [
  "best_cost_quality",
  "cheapest_compatible",
  "lowest_latency",
  "keep_current_provider",
] as const;
export type RankingObjective = (typeof RANKING_OBJECTIVE_VALUES)[number];

export const INTAKE_MODE_VALUES = [
  "manual",
  "plain_english",
  "csv_upload",
  "json_import",
  "billing_export",
  "provider_usage_api",
] as const;
export type IntakeMode = (typeof INTAKE_MODE_VALUES)[number];

export const LINE_DATA_SOURCE_VALUES = [
  "manual",
  "plain_english",
  "csv_upload",
  "json_import",
  "billing_csv",
  "provider_usage_api",
] as const;
export type LineDataSource = (typeof LINE_DATA_SOURCE_VALUES)[number];

export const CURRENCY_LABELS: Record<SupportedCurrency, string> = {
  USD: "USD ($)",
  EUR: "EUR (€)",
  GBP: "GBP (£)",
  INR: "INR (₹)",
};

export const REGION_LABELS: Record<InferenceRegion, string> = {
  global: "Global Standard Routing",
  us: "US Data Residency",
  eu: "EU Sovereign Residency",
  ap_south_1: "India / Mumbai (ap-south-1)",
};

export const FIELD_PROVENANCE_VALUES = [
  "explicit",
  "inferred",
  "missing",
  "imported_billing",
  "verified_provider",
  "estimated",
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
  aws_bedrock: "AWS Bedrock",
  mistral: "Mistral AI",
  deepseek: "DeepSeek",
  groq: "Groq",
  together_ai: "Together AI",
  fireworks_ai: "Fireworks AI",
};

export const PROVIDER_DESCRIPTIONS: Record<
  ProviderId,
  { readonly shortTag: string; readonly summary: string }
> = {
  openai: {
    shortTag: "GPT-6 / GPT-4 Series",
    summary:
      "Frontier Astra, balanced Sol/Terra & Luna compact endpoints with prefix caching and 50% 24h Batch.",
  },
  anthropic: {
    shortTag: "Claude 5.5 Family",
    summary:
      "Opus, Sonnet & Haiku 1M-context models with prompt caching, 50% Message Batches & US zone options.",
  },
  google: {
    shortTag: "Gemini 4 & Flash-Lite",
    summary:
      "Carbon reasoning flagship, Hydrogen everyday workhorse & Flash-Lite high-throughput batch endpoints.",
  },
  aws_bedrock: {
    shortTag: "Amazon Nova & Hosted Open",
    summary:
      "AWS-managed Nova Premier/Pro/Lite/Micro & Llama 3.3 with 50% S3 batch, 75% Nova cache & regional profiles.",
  },
  mistral: {
    shortTag: "Large 4, Small 4 & Ministral",
    summary:
      "Updated Mistral Large 4 ($0.70/$2.10), Small 4 & Ministral 3 with 50% Batch and EU regional endpoints.",
  },
  deepseek: {
    shortTag: "V4 Pro & V4.1 Flash",
    summary:
      "Disk-backed KV caching and automatic 50% Off-Peak UTC window rates outside business hours.",
  },
  groq: {
    shortTag: "LPU-Hosted Open-Weight",
    summary:
      "Low-latency LPU inference across Llama 3.3 70B, Llama 4 Maverick 17B & Llama 3.1 8B Instant.",
  },
  together_ai: {
    shortTag: "Serverless Open-Weight & Batch",
    summary:
      "Hosted DeepSeek & Llama models with automatic prefix caching and 50% 24h JSONL batch discounts.",
  },
  fireworks_ai: {
    shortTag: "Serverless & 50% Spot Tiers",
    summary:
      "High-throughput Kimi, GLM-5.3 & DeepSeek V4.1 Flash endpoints supporting cache hits and Spot async jobs.",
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
    "Restrict recommendations strictly to frontier-verified models for critical reasoning.",
  good_enough:
    "Accept strong mid-tier models (and efficient tiers for structured extraction and summarisation).",
  cheapest_that_works:
    "Prioritize lowest cost among verified compatible models meeting hard task & capability requirements.",
};

export const RANKING_OBJECTIVE_LABELS: Record<RankingObjective, string> = {
  best_cost_quality: "Best cost / quality balance",
  cheapest_compatible: "Cheapest compatible model",
  lowest_latency: "Lowest verified latency / edge speed",
  keep_current_provider: "Same provider optimization",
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
    avgInputTokens: 650,
    avgOutputTokens: 80,
    repeatedPrefixShare: 0.45,
    batchEligibleShare: 0.85,
  },
  summarisation: {
    avgInputTokens: 3200,
    avgOutputTokens: 420,
    repeatedPrefixShare: 0.25,
    batchEligibleShare: 0.6,
  },
  code_generation: {
    avgInputTokens: 3500,
    avgOutputTokens: 700,
    repeatedPrefixShare: 0.35,
    batchEligibleShare: 0.1,
  },
  rag_qa: {
    avgInputTokens: 2800,
    avgOutputTokens: 320,
    repeatedPrefixShare: 0.55,
    batchEligibleShare: 0,
  },
  agentic_multi_step: {
    avgInputTokens: 4500,
    avgOutputTokens: 900,
    repeatedPrefixShare: 0.45,
    batchEligibleShare: 0.15,
  },
};
