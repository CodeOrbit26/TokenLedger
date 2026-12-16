import { getCatalogModel } from "@/lib/catalog/models";
import type { WorkloadSubmissionInput } from "@/lib/schemas/workload";

export const DEMO_REPORT_ID = "demo-support-saas";

export const DEMO_SUPPORT_SAAS_SUBMISSION: WorkloadSubmissionInput = {
  intakeMode: "manual",
  lines: [
    {
      label: "Customer Support Copilot",
      provider: "openai",
      modelSlug: "gpt-4o",
      monthlyRequests: 40000,
      avgInputTokens: 2800,
      avgOutputTokens: 450,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.65,
      batchEligibleShare: 0.0,
      inferredFields: [],
    },
    {
      label: "Nightly Ticket Tagging & Extraction",
      provider: "openai",
      modelSlug: "gpt-4o",
      monthlyRequests: 200000,
      avgInputTokens: 900,
      avgOutputTokens: 120,
      taskType: "classification_extraction",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.4,
      batchEligibleShare: 0.95,
      inferredFields: [],
    },
  ],
};

export const EXAMPLE_WORKLOAD_PRESETS: Array<{
  id: string;
  title: string;
  description: string;
  submission: WorkloadSubmissionInput;
}> = [
  {
    id: "support-plus-nightly",
    title: "Support Bot + Nightly Tagging",
    description:
      "40k GPT-4o chats/mo with a shared system prompt plus 200k nightly ticket classifications.",
    submission: DEMO_SUPPORT_SAAS_SUBMISSION,
  },
  {
    id: "coding-agent-team",
    title: "PR Review & Docs Q&A",
    description:
      "25k Claude Opus 5.5 code reviews/mo plus 120k RAG knowledge lookups on Gemini 4 Carbon.",
    submission: {
      intakeMode: "manual",
      lines: [
        {
          label: "Automated PR Review Agent",
          provider: "anthropic",
          modelSlug: "claude-opus-5-5",
          monthlyRequests: 25000,
          avgInputTokens: 6000,
          avgOutputTokens: 850,
          taskType: "code_generation",
          qualityRequirement: "must_stay_frontier",
          repeatedPrefixShare: 0.45,
          batchEligibleShare: 0.2,
          inferredFields: [],
        },
        {
          label: "Internal Docs RAG Assistant",
          provider: "google",
          modelSlug: "gemini-4-carbon",
          monthlyRequests: 120000,
          avgInputTokens: 3200,
          avgOutputTokens: 380,
          taskType: "rag_qa",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.6,
          batchEligibleShare: 0.0,
          inferredFields: [],
        },
      ],
    },
  },
  {
    id: "already-efficient",
    title: "Already Lean Classifier",
    description:
      "60k/mo high-throughput tagging already running on Llama 3.1 8B Instant.",
    submission: {
      intakeMode: "manual",
      lines: [
        {
          label: "Inbound Webhook Classifier",
          provider: "groq",
          modelSlug: "llama-3.1-8b-instant",
          monthlyRequests: 60000,
          avgInputTokens: 450,
          avgOutputTokens: 60,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixShare: 0.2,
          batchEligibleShare: 0.0,
          inferredFields: [],
        },
      ],
    },
  },
];

export function validateCatalogModelSlugs(
  submission: WorkloadSubmissionInput,
): string[] {
  const errors: string[] = [];
  for (const line of submission.lines) {
    const found = getCatalogModel(line.modelSlug);
    if (!found) {
      errors.push(`Unknown model "${line.modelSlug}" in line "${line.label}".`);
    } else if (found.provider !== line.provider) {
      errors.push(
        `Model "${line.modelSlug}" belongs to provider "${found.provider}", not "${line.provider}".`,
      );
    }
  }
  return errors;
}
