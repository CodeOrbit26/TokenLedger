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

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google (Gemini)",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq (Llama)",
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
