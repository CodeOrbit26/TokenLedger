import type {
  QualityRequirement,
  QualityTier,
  TaskType,
} from "@/lib/schemas/workload-constants";

export interface QualityTierPlacement {
  readonly qualityTier: QualityTier;
  readonly benchmarkSourceName: string;
  readonly benchmarkSourceUrl: string;
  readonly rationale: string;
}

const AA_URL = "https://artificialanalysis.ai/leaderboards/models";
const OPENAI_URL = "https://openai.com/api/pricing/";
const ANTHROPIC_URL = "https://www.anthropic.com/pricing";
const GOOGLE_URL = "https://ai.google.dev/gemini-api/docs/pricing";
const MISTRAL_URL = "https://mistral.ai/pricing";
const DEEPSEEK_URL = "https://api-docs.deepseek.com/quick_start/pricing";
const GROQ_URL = "https://groq.com/pricing";

function uniformTiers(
  tiers: Record<TaskType, QualityTier>,
  benchmarkSourceName: string,
  benchmarkSourceUrl: string,
  rationales: Partial<Record<TaskType, string>>,
  defaultRationale: string,
): Record<TaskType, QualityTierPlacement> {
  return {
    chat: {
      qualityTier: tiers.chat,
      benchmarkSourceName,
      benchmarkSourceUrl,
      rationale: rationales.chat ?? defaultRationale,
    },
    classification_extraction: {
      qualityTier: tiers.classification_extraction,
      benchmarkSourceName,
      benchmarkSourceUrl,
      rationale: rationales.classification_extraction ?? defaultRationale,
    },
    summarisation: {
      qualityTier: tiers.summarisation,
      benchmarkSourceName,
      benchmarkSourceUrl,
      rationale: rationales.summarisation ?? defaultRationale,
    },
    code_generation: {
      qualityTier: tiers.code_generation,
      benchmarkSourceName,
      benchmarkSourceUrl,
      rationale: rationales.code_generation ?? defaultRationale,
    },
    rag_qa: {
      qualityTier: tiers.rag_qa,
      benchmarkSourceName,
      benchmarkSourceUrl,
      rationale: rationales.rag_qa ?? defaultRationale,
    },
    agentic_multi_step: {
      qualityTier: tiers.agentic_multi_step,
      benchmarkSourceName,
      benchmarkSourceUrl,
      rationale: rationales.agentic_multi_step ?? defaultRationale,
    },
  };
}

export const MODEL_QUALITY_MATRIX: Record<
  string,
  Record<TaskType, QualityTierPlacement>
> = {
  "gpt-6.2-astra": uniformTiers(
    {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multi_step: "frontier",
    },
    "Artificial Analysis Intelligence Index",
    AA_URL,
    {},
    "Top-tier OpenAI reasoning model across all complex benchmarks.",
  ),
  "gpt-4o": uniformTiers(
    {
      chat: "frontier",
      classification_extraction: "strong",
      summarisation: "frontier",
      code_generation: "strong",
      rag_qa: "frontier",
      agentic_multi_step: "strong",
    },
    "OpenAI Model Benchmarks",
    OPENAI_URL,
    {},
    "Legacy GPT-4-class flagship often replaceable by newer high-efficiency tiers.",
  ),
  "gpt-4.1": uniformTiers(
    {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "strong",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multi_step: "strong",
    },
    "OpenAI GPT-4.1 Benchmarks",
    OPENAI_URL,
    {},
    "1M-context general baseline with strong coding and instruction adherence.",
  ),
  "gpt-6.1-sol": uniformTiers(
    {
      chat: "strong",
      classification_extraction: "strong",
      summarisation: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multi_step: "strong",
    },
    "Artificial Analysis Intelligence Index",
    AA_URL,
    {},
    "Balanced OpenAI mid-tier with 95% cache read discount and strong fidelity.",
  ),
  "gpt-4.1-mini": uniformTiers(
    {
      chat: "strong",
      classification_extraction: "strong",
      summarisation: "strong",
      code_generation: "efficient",
      rag_qa: "strong",
      agentic_multi_step: "efficient",
    },
    "OpenAI Model Benchmarks",
    OPENAI_URL,
    {},
    "High-value mid-tier suited for structured extraction, RAG, and production chat.",
  ),
  "gpt-6-luna": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "efficient",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "Artificial Analysis Speed & Cost",
    AA_URL,
    {},
    "Compact high-throughput OpenAI tier built for classification and simple chat.",
  ),
  "gpt-4o-mini": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "efficient",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "OpenAI Pricing & Benchmarks",
    OPENAI_URL,
    {},
    "Legacy compact GPT-4-class tier for routine tasks.",
  ),
  "claude-opus-5-5": uniformTiers(
    {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multi_step: "frontier",
    },
    "Artificial Analysis Intelligence Index",
    AA_URL,
    {},
    "Top-2 frontier composite score across coding, reasoning, and agentic tasks.",
  ),
  "claude-sonnet-5-5": uniformTiers(
    {
      chat: "strong",
      classification_extraction: "strong",
      summarisation: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multi_step: "strong",
    },
    "Artificial Analysis Intelligence Index",
    AA_URL,
    {},
    "Strong mid-tier leader delivering near-frontier synthesis at half Opus pricing.",
  ),
  "claude-haiku-5-5": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "efficient",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "Anthropic Model Docs",
    ANTHROPIC_URL,
    {},
    "Low-latency compact Anthropic model ideal for classification and light summaries.",
  ),
  "gemini-4-carbon": uniformTiers(
    {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multi_step: "frontier",
    },
    "Artificial Analysis Intelligence Index",
    AA_URL,
    {},
    "Google flagship reasoning model for heavy multi-step and 1M-context workloads.",
  ),
  "gemini-4-hydrogen": uniformTiers(
    {
      chat: "strong",
      classification_extraction: "strong",
      summarisation: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multi_step: "strong",
    },
    "Google Gemini API Docs",
    GOOGLE_URL,
    {},
    "Fast everyday Gemini 4 workhorse balancing latency, 1M context, and quality.",
  ),
  "gemini-3.1-flash-lite": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "efficient",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "Google Gemini API Docs",
    GOOGLE_URL,
    {},
    "High-volume budget Gemini tier suited for tagging, triage, and high-throughput Q&A.",
  ),
  "mistral-large-4": uniformTiers(
    {
      chat: "strong",
      classification_extraction: "strong",
      summarisation: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multi_step: "strong",
    },
    "Mistral Pricing & Benchmarks",
    MISTRAL_URL,
    {},
    "Mistral 1M-context flagship delivering strong multilingual synthesis at $1.36/$4.18.",
  ),
  "mistral-small-latest": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "efficient",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "Mistral Pricing & Benchmarks",
    MISTRAL_URL,
    {},
    "Mistral efficient mid-tier with 90% cache read savings and 50% batch discount.",
  ),
  "ministral-3b-2512": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "efficient",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "Mistral Model Card",
    MISTRAL_URL,
    {},
    "Edge 3B model optimized for deterministic classification and lightweight routing.",
  ),
  "deepseek-v4-pro": uniformTiers(
    {
      chat: "strong",
      classification_extraction: "strong",
      summarisation: "strong",
      code_generation: "frontier",
      rag_qa: "strong",
      agentic_multi_step: "frontier",
    },
    "Artificial Analysis Coding & Reasoning",
    DEEPSEEK_URL,
    {
      code_generation:
        "Frontier-ranked coding performance at $1.32/$3.96 Peak token pricing.",
      agentic_multi_step:
        "Unified thinking mode handles multi-step reasoning at high cost efficiency.",
    },
    "Near-frontier open-weight flagship with aggressive KV cache read rates.",
  ),
  "deepseek-flash": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "strong",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "DeepSeek API Docs & AA",
    DEEPSEEK_URL,
    {
      code_generation:
        "Strong coding loop accuracy while keeping output cost at $1.20/1M Peak.",
    },
    "Fast MoE tier offering $0.006/1M cache hits for repeated context workloads.",
  ),
  "deepseek-flash-offpeak": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "strong",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "DeepSeek Off-Peak Schedule",
    DEEPSEEK_URL,
    {},
    "50% Off-Peak UTC rate ideal for scheduled async jobs and non-urgent pipelines.",
  ),
  "llama-3.3-70b-versatile": uniformTiers(
    {
      chat: "strong",
      classification_extraction: "strong",
      summarisation: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multi_step: "efficient",
    },
    "Artificial Analysis Open-Weight Index",
    GROQ_URL,
    {},
    "Fast open-weight 70B hosted on Groq LPU with predictable low output cost.",
  ),
  "llama-4-maverick-17b-128e-instruct": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "efficient",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "GroqCloud Model Catalog",
    GROQ_URL,
    {},
    "Low-latency open-weight MoE hosted on Groq LPU.",
  ),
  "llama-3.1-8b-instant": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "efficient",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "GroqCloud Model Catalog",
    GROQ_URL,
    {},
    "Ultra-low-cost $0.05/$0.08 open-weight 8B model for simple classification and routing.",
  ),
};

export function getQualityTierPlacement(
  modelSlug: string,
  taskType: TaskType,
): QualityTierPlacement | undefined {
  return MODEL_QUALITY_MATRIX[modelSlug]?.[taskType];
}

/**
 * Determines whether a candidate model's quality tier satisfies the user's
 * stated requirement for the given task type.
 */
export function meetsQualityRequirement(
  tier: QualityTier,
  requirement: QualityRequirement,
  taskType: TaskType,
): boolean {
  if (requirement === "must_stay_frontier") {
    return tier === "frontier";
  }

  if (requirement === "good_enough") {
    if (tier === "frontier" || tier === "strong") {
      return true;
    }
    // Compact efficient models qualify under "good_enough" only for structured
    // classification/extraction and routine summarisation tasks.
    return (
      taskType === "classification_extraction" || taskType === "summarisation"
    );
  }

  // "cheapest_that_works" accepts all three tiers, except edge/3B-class models
  // are guarded separately if needed; all catalog tiers meet minimum baseline.
  return true;
}
