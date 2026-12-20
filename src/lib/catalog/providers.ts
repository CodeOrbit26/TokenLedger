import type { PricingProvider, PricingSource } from "@/lib/catalog/types";

export const PRICING_VERIFIED_TIMESTAMP = "2026-12-20T13:30:00Z";
export const PRICING_EFFECTIVE_DATE = "2026-12-20";

export const PRICING_PROVIDERS: readonly PricingProvider[] = [
  {
    id: "openai",
    displayName: "OpenAI",
    shortTag: "GPT-6 / GPT-4 Series",
    summary:
      "Frontier reasoning (GPT-6.3 Astra), everyday workhorse (GPT-6.2 Sol / 6.1 Terra), and high-volume compact endpoints.",
    billingStructureNote:
      "Automatic prompt caching (>=1,024 tokens, 30m default TTL at 1.25x write / 2.5x for 12h TTL), 50% asynchronous 24h Batch API, >272K context triggers 2x input & 1.5x output on GPT-6, ~10% US data residency premium. Legacy GPT-4o / GPT-4.1 shut down Jan 14, 2027.",
    officialPricingUrl: "https://openai.com/api/pricing/",
    supportsPromptCaching: true,
    supportsBatchApi: true,
    supportsRegionalPricing: true,
    usageApiSupport: "api_supported",
    usageApiDocsUrl: "https://platform.openai.com/docs/api-reference/usage",
  },
  {
    id: "anthropic",
    displayName: "Anthropic",
    shortTag: "Claude 5.5 Family",
    summary:
      "Claude Opus 5.5, Sonnet 5.5, and Haiku 5.5 with 1M-token windows, prompt caching, and Message Batches.",
    billingStructureNote:
      "Prompt cache writes carry 1.25x (5m TTL) or 2x (1h TTL) rates; Haiku enforces 4,096-token cache min and 5x surcharge above 100K input tokens; US-only zone adds 1.1x.",
    officialPricingUrl: "https://www.anthropic.com/pricing",
    supportsPromptCaching: true,
    supportsBatchApi: true,
    supportsRegionalPricing: true,
    usageApiSupport: "api_supported",
    usageApiDocsUrl: "https://docs.anthropic.com/en/api/usage-cost-api",
  },
  {
    id: "google",
    displayName: "Google (Gemini)",
    shortTag: "Gemini 4 & Flash-Lite",
    summary:
      "Gemini 4 Carbon, Gemini 4 Hydrogen, and Flash-Lite on Google AI Studio / Developer paid tier with 1M context.",
    billingStructureNote:
      "Explicit context caching requires 2,048–4,096 tokens min (60m default TTL); Batch API discounts standard input/output rates by 50%.",
    officialPricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    supportsPromptCaching: true,
    supportsBatchApi: true,
    supportsRegionalPricing: false,
    usageApiSupport: "csv_export_only",
    usageApiDocsUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  {
    id: "aws_bedrock",
    displayName: "AWS Bedrock",
    shortTag: "Amazon Nova & Managed Open",
    summary:
      "Fully managed AWS inference hosting Amazon Nova (Premier, Pro, Lite, Micro) and Llama 3.3 inside AWS VPC boundaries.",
    billingStructureNote:
      "50% asynchronous S3 Batch Inference (including Meta Llama 3.3 70B); Amazon Nova prompt caching gives 90% cache-read discount (zero write surcharge, min 1,000 / max 20,000 tokens, 5m TTL, incompatible with Batch). Mumbai (ap-south-1) uses Cross-Region Inference Profiles.",
    officialPricingUrl: "https://aws.amazon.com/bedrock/pricing/",
    supportsPromptCaching: true,
    supportsBatchApi: true,
    supportsRegionalPricing: true,
    usageApiSupport: "csv_export_only",
    usageApiDocsUrl: "https://docs.aws.amazon.com/cur/latest/userguide/what-is-cur.html",
  },
  {
    id: "mistral",
    displayName: "Mistral AI",
    shortTag: "Large 4, Small 4 & Ministral",
    summary:
      "European enterprise foundation models including updated Mistral Large 4 ($0.70/$2.10), Small 4, and edge Ministral 3B.",
    billingStructureNote:
      "Prompt caching rate published for Mistral Large 4 ($0.07/1M read; Small 4 and Ministral 3 cached rates unlisted and conservatively omitted); Batch API offers 50% discounts; EU-pinned residency adds ~10%.",
    officialPricingUrl: "https://mistral.ai/pricing",
    supportsPromptCaching: true,
    supportsBatchApi: true,
    supportsRegionalPricing: true,
    usageApiSupport: "csv_export_only",
    usageApiDocsUrl: "https://mistral.ai/pricing",
  },
  {
    id: "deepseek",
    displayName: "DeepSeek",
    shortTag: "DeepSeek V4 Pro & Flash",
    summary:
      "MoE reasoning and throughput models with automatic disk-backed KV cache hits and 50% Off-Peak UTC scheduling windows.",
    billingStructureNote:
      "No separate 24h Batch API; automatic 50% Off-Peak rates apply outside 01:00–04:00 & 06:00–10:00 UTC weekdays (weekends/holidays all Off-Peak).",
    officialPricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    supportsPromptCaching: true,
    supportsBatchApi: false,
    supportsRegionalPricing: false,
    usageApiSupport: "csv_export_only",
    usageApiDocsUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },
  {
    id: "groq",
    displayName: "Groq",
    shortTag: "LPU-Hosted Open-Weight",
    summary:
      "Ultra-low-latency LPU serverless inference across Llama 3.3 70B, Llama 4 Maverick 17B, and Llama 3.1 8B Instant.",
    billingStructureNote:
      "Production availability for Llama 3.3 70B & Llama 3.1 8B operates on Enterprise / Contact Sales terms; listed rates reflect standard historical reference pricing ($0.59/$0.79, $0.05/$0.08). Caching/batch omitted conservatively.",
    officialPricingUrl: "https://groq.com/pricing",
    supportsPromptCaching: false,
    supportsBatchApi: false,
    supportsRegionalPricing: false,
    usageApiSupport: "csv_export_only",
    usageApiDocsUrl: "https://groq.com/pricing",
  },
  {
    id: "together_ai",
    displayName: "Together AI",
    shortTag: "Serverless Open-Weight & Batch",
    summary:
      "Hosted open-weight Llama and DeepSeek endpoints supporting automatic best-effort prefix caching and 50% 24h JSONL Batch.",
    billingStructureNote:
      "Batch API (up to 24h JSONL) markets up to 50% off on explicitly discounted models only—verify per-model eligibility in Together dashboard; shared prefix cache is best-effort on select models.",
    officialPricingUrl: "https://www.together.ai/pricing",
    supportsPromptCaching: true,
    supportsBatchApi: true,
    supportsRegionalPricing: false,
    usageApiSupport: "csv_export_only",
    usageApiDocsUrl: "https://www.together.ai/pricing",
  },
  {
    id: "fireworks_ai",
    displayName: "Fireworks AI",
    shortTag: "Serverless, Cache & 50% Spot",
    summary:
      "High-throughput OpenAI-compatible hosting for Kimi K3.1 Pro, GLM-5.3, DeepSeek V4.1 Flash, and GLM-5.3 Flash.",
    billingStructureNote:
      "Supports cached input discounts without write fees, 50% Spot mode for deferrable background/batch jobs (best-effort Tier 3+), and 1.25x US geo-pinned routing.",
    officialPricingUrl: "https://fireworks.ai/pricing",
    supportsPromptCaching: true,
    supportsBatchApi: true,
    supportsRegionalPricing: true,
    usageApiSupport: "csv_export_only",
    usageApiDocsUrl: "https://fireworks.ai/pricing",
  },
];

const VERIFIED_2026_12_20_PROVIDERS = new Set([
  "openai",
  "anthropic",
  "google",
  "aws_bedrock",
  "mistral",
  "deepseek",
  "groq",
  "together_ai",
  "fireworks_ai",
]);

export const PRICING_SOURCES: readonly PricingSource[] = PRICING_PROVIDERS.map(
  (provider) => {
    const verified = VERIFIED_2026_12_20_PROVIDERS.has(provider.id);
    return {
      sourceId: `src_${provider.id}_2026_12_20`,
      providerId: provider.id,
      title: `${provider.displayName} Official API Pricing Documentation`,
      officialUrl: provider.officialPricingUrl,
      verificationMethod: verified
        ? "official_docs_verified"
        : "controlled_ingestion",
      lastCheckedAt: PRICING_VERIFIED_TIMESTAMP,
      notes: provider.billingStructureNote,
    };
  },
);

export function getPricingProvider(
  providerId: string,
): PricingProvider | undefined {
  return PRICING_PROVIDERS.find((p) => p.id === providerId);
}
