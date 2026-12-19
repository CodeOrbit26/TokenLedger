import { resolveCanonicalModelSlug } from "@/lib/catalog/models";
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
  readonly knownLimitations: string;
  readonly confidence: "high" | "medium" | "unverified";
}

const AA_URL = "https://artificialanalysis.ai/leaderboards/models";
const OPENAI_URL = "https://openai.com/api/pricing/";
const ANTHROPIC_URL = "https://www.anthropic.com/pricing";
const GOOGLE_URL = "https://ai.google.dev/gemini-api/docs/pricing";
const AWS_BEDROCK_URL = "https://aws.amazon.com/bedrock/pricing/";
const MISTRAL_URL = "https://mistral.ai/pricing";
const DEEPSEEK_URL = "https://api-docs.deepseek.com/quick_start/pricing";
const GROQ_URL = "https://groq.com/pricing";
const TOGETHER_URL = "https://www.together.ai/pricing";
const FIREWORKS_URL = "https://fireworks.ai/pricing";

const RESTRICTED_MODEL_TASKS: Record<string, ReadonlySet<TaskType>> = {
  "ministral-3b-2512": new Set(["code_generation", "agentic_multi_step"]),
};

function uniformTiers(
  tiers: Record<TaskType, QualityTier>,
  benchmarkSourceName: string,
  benchmarkSourceUrl: string,
  rationales: Partial<Record<TaskType, string>>,
  defaultRationale: string,
  knownLimitations: string,
  confidence: "high" | "medium" | "unverified" = "high",
): Record<TaskType, QualityTierPlacement> {
  return {
    chat: {
      qualityTier: tiers.chat,
      benchmarkSourceName,
      benchmarkSourceUrl,
      rationale: rationales.chat ?? defaultRationale,
      knownLimitations,
      confidence,
    },
    classification_extraction: {
      qualityTier: tiers.classification_extraction,
      benchmarkSourceName,
      benchmarkSourceUrl,
      rationale: rationales.classification_extraction ?? defaultRationale,
      knownLimitations,
      confidence,
    },
    summarisation: {
      qualityTier: tiers.summarisation,
      benchmarkSourceName,
      benchmarkSourceUrl,
      rationale: rationales.summarisation ?? defaultRationale,
      knownLimitations,
      confidence,
    },
    code_generation: {
      qualityTier: tiers.code_generation,
      benchmarkSourceName,
      benchmarkSourceUrl,
      rationale: rationales.code_generation ?? defaultRationale,
      knownLimitations,
      confidence,
    },
    rag_qa: {
      qualityTier: tiers.rag_qa,
      benchmarkSourceName,
      benchmarkSourceUrl,
      rationale: rationales.rag_qa ?? defaultRationale,
      knownLimitations,
      confidence,
    },
    agentic_multi_step: {
      qualityTier: tiers.agentic_multi_step,
      benchmarkSourceName,
      benchmarkSourceUrl,
      rationale: rationales.agentic_multi_step ?? defaultRationale,
      knownLimitations,
      confidence,
    },
  };
}

function unverifiedTiers(
  sourceName: string,
  sourceUrl: string,
  limitations: string,
): Record<TaskType, QualityTierPlacement> {
  return uniformTiers(
    {
      chat: "unverified",
      classification_extraction: "unverified",
      summarisation: "unverified",
      code_generation: "unverified",
      rag_qa: "unverified",
      agentic_multi_step: "unverified",
    },
    sourceName,
    sourceUrl,
    {},
    "Official provider pricing and capabilities are verified, but independent cross-task benchmark placement is unverified.",
    limitations,
    "unverified",
  );
}

export const MODEL_QUALITY_MATRIX: Record<
  string,
  Record<TaskType, QualityTierPlacement>
> = {
  "gpt-6.3-astra": uniformTiers(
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
    "Top-tier OpenAI reasoning model across complex reasoning, coding, and agentic benchmarks.",
    "High cost ($8/$40 per 1M); prompts >272K trigger 2x long-context multiplier.",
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
    "Higher token pricing than newer GPT-6.2 Sol / Gemini Hydrogen tiers.",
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
    "Higher token rates than GPT-6.1 Terra on standard workflows.",
  ),
  "gpt-6.2-sol": uniformTiers(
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
    "Balanced OpenAI mid-tier ($2/$10) with 95% cache read discount and strong fidelity.",
    "272K context ceiling before 2x long-context surcharge.",
  ),
  "gpt-6.1-terra": uniformTiers(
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
    "OpenAI efficient mid-tier ($1/$5) delivering strong synthesis and structured JSON reliability.",
    "272K context threshold triggers 2x long-context rate.",
    "medium",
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
    "Less suited for open-ended multi-file code architecture.",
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
    "Higher hallucination risk on ambiguous multi-hop synthesis.",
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
    "Outpriced and outperformed by GPT-6 Luna and Flash-Lite.",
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
    "Top-tier frontier composite score across coding, reasoning, and agentic tasks.",
    "5x output token pricing ($20/1M) penalizes verbose generation.",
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
    "5m cache TTL requires steady request cadence for warm hits.",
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
    "Requires 4,096 prefix tokens for caching and 5x pricing >100K input.",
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
    "4,096-token minimum floor for explicit context caching.",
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
    "4,096-token minimum floor for explicit context caching.",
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
    "2,048-token cache floor; weaker on deep multi-file code synthesis.",
  ),
  "amazon-nova-premier": unverifiedTiers(
    "AWS Bedrock Nova Pricing",
    AWS_BEDROCK_URL,
    "Independent cross-task leaderboard parity unverified; excluded from automatic quality-preserving downgrades.",
  ),
  "amazon-nova-pro": unverifiedTiers(
    "AWS Bedrock Nova Pricing",
    AWS_BEDROCK_URL,
    "Independent cross-task leaderboard parity unverified; excluded from automatic quality-preserving downgrades.",
  ),
  "amazon-nova-lite": unverifiedTiers(
    "AWS Bedrock Nova Pricing",
    AWS_BEDROCK_URL,
    "Independent cross-task leaderboard parity unverified; excluded from automatic quality-preserving downgrades.",
  ),
  "amazon-nova-micro": unverifiedTiers(
    "AWS Bedrock Nova Pricing",
    AWS_BEDROCK_URL,
    "Text-only compact tier; independent cross-task leaderboard parity unverified.",
  ),
  "bedrock-llama-3.3-70b": uniformTiers(
    {
      chat: "strong",
      classification_extraction: "strong",
      summarisation: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multi_step: "efficient",
    },
    "Artificial Analysis Open-Weight Index",
    AWS_BEDROCK_URL,
    {},
    "Same open-weight Llama 3.3 70B architecture hosted inside AWS Bedrock VPC.",
    "128K context ceiling; no documented prefix cache or Bedrock Nova Batch rate.",
    "medium",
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
    "Mistral 1M-context flagship delivering strong multilingual synthesis at $0.70/$2.10.",
    "Ephemeral prefix cache (<5m TTL) suits steady traffic; EU geo-pinning adds ~10%.",
    "medium",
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
    "256K context cap; less capable on complex tool orchestration.",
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
    "Excluded from code generation and multi-step agents due to edge-size capability limits.",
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
        "Frontier-ranked coding performance at $1.32/$3.96 Peak token pricing ($0.66/$1.98 Off-Peak).",
      agentic_multi_step:
        "Unified thinking mode handles multi-step reasoning at high cost efficiency.",
    },
    "Near-frontier open-weight flagship with aggressive KV cache read rates.",
    "No dedicated 24h Batch API; subject to Peak UTC rates & data-residency review.",
    "medium",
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
        "Strong coding loop accuracy while keeping output cost at $1.20/1M Peak ($0.60 Off-Peak).",
    },
    "Fast MoE tier offering $0.006/1M cache hits and automatic 50% Off-Peak UTC scheduling.",
    "No dedicated 24h Batch API; Peak pricing applies during UTC business windows.",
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
    "131K context window; no prefix caching or Batch API discount modeled.",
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
    "131K context window; no prefix caching or Batch API discount modeled.",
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
    "Small 8B capacity unsuitable for complex synthesis; no caching/batch discount.",
  ),
  "together-deepseek-v4-pro": uniformTiers(
    {
      chat: "strong",
      classification_extraction: "strong",
      summarisation: "strong",
      code_generation: "frontier",
      rag_qa: "strong",
      agentic_multi_step: "frontier",
    },
    "Artificial Analysis Open-Weight Index",
    TOGETHER_URL,
    {},
    "Same open-weight DeepSeek V4 Pro weights hosted on US US/SOC2 Together AI endpoints.",
    "No documented KV cache read tier on serverless Together; supports 50% Batch API.",
    "medium",
  ),
  "together-llama-3.3-70b": uniformTiers(
    {
      chat: "strong",
      classification_extraction: "strong",
      summarisation: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multi_step: "efficient",
    },
    "Artificial Analysis Open-Weight Index",
    TOGETHER_URL,
    {},
    "Managed Llama 3.3 70B Instruct Turbo hosted on Together AI with 50% Batch support.",
    "128K context limit; symmetric $0.88/$0.88 input/output pricing.",
    "medium",
  ),
  "together-deepseek-flash": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "strong",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "Together AI Pricing & AA Open-Weight",
    TOGETHER_URL,
    {},
    "DeepSeek Flash weights hosted on Together AI ($0.14/$0.28) with 50% Batch support.",
    "Cache read savings require sticky prefix routing.",
    "medium",
  ),
  "together-llama-3.1-8b": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "efficient",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "Together AI Pricing",
    TOGETHER_URL,
    {},
    "Llama 3.1 8B Turbo hosted on Together AI with Batch API eligibility.",
    "Compact 8B parameter capacity.",
    "medium",
  ),
  "fireworks-kimi-k3.1-pro": unverifiedTiers(
    "Fireworks AI Pricing",
    FIREWORKS_URL,
    "Independent cross-task leaderboard parity unverified; US geo-pinning adds 1.25x.",
  ),
  "fireworks-glm-5.3": unverifiedTiers(
    "Fireworks AI Pricing",
    FIREWORKS_URL,
    "Independent cross-task leaderboard parity unverified; US geo-pinning adds 1.25x.",
  ),
  "fireworks-deepseek-v4.1-flash": uniformTiers(
    {
      chat: "efficient",
      classification_extraction: "efficient",
      summarisation: "efficient",
      code_generation: "strong",
      rag_qa: "efficient",
      agentic_multi_step: "efficient",
    },
    "Fireworks AI & Open-Weight Index",
    FIREWORKS_URL,
    {},
    "DeepSeek Flash open-weight series hosted on Fireworks FireAttention with 50% Spot batch.",
    "US geo-pinning applies 1.25x multiplier.",
    "medium",
  ),
  "fireworks-glm-5.3-flash": unverifiedTiers(
    "Fireworks AI Pricing",
    FIREWORKS_URL,
    "Independent cross-task leaderboard parity unverified; US geo-pinning adds 1.25x.",
  ),
};

export function getQualityTierPlacement(
  modelSlug: string,
  taskType: TaskType,
): QualityTierPlacement | undefined {
  const canonical = resolveCanonicalModelSlug(modelSlug);
  return MODEL_QUALITY_MATRIX[canonical]?.[taskType];
}

export function isModelSupportedForTask(
  modelSlug: string,
  taskType: TaskType,
): boolean {
  const canonical = resolveCanonicalModelSlug(modelSlug);
  const blockedTasks = RESTRICTED_MODEL_TASKS[canonical];
  if (blockedTasks?.has(taskType)) {
    return false;
  }
  return Boolean(getQualityTierPlacement(canonical, taskType));
}

export function meetsQualityRequirement(
  tier: QualityTier,
  requirement: QualityRequirement,
  taskType: TaskType,
  modelSlug?: string,
): boolean {
  if (modelSlug && !isModelSupportedForTask(modelSlug, taskType)) {
    return false;
  }

  // Never recommend an unverified model automatically to preserve safety guarantees.
  if (tier === "unverified") {
    return false;
  }

  if (requirement === "must_stay_frontier") {
    return tier === "frontier";
  }

  if (requirement === "good_enough") {
    if (tier === "frontier" || tier === "strong") {
      return true;
    }
    return (
      taskType === "classification_extraction" || taskType === "summarisation"
    );
  }

  return true;
}
