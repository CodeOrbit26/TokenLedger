import { z } from "zod";
import {
  CURRENCY_VALUES,
  FIELD_PROVENANCE_VALUES,
  INTAKE_MODE_VALUES,
  LINE_DATA_SOURCE_VALUES,
  MODALITY_VALUES,
  PROVIDER_VALUES,
  QUALITY_REQUIREMENT_VALUES,
  RANKING_OBJECTIVE_VALUES,
  REGION_VALUES,
  TASK_TYPE_VALUES,
  type FieldProvenanceStatus,
  type WorkloadProvenanceField,
} from "@/lib/schemas/workload-constants";

export * from "@/lib/schemas/workload-constants";

export const PROVIDERS = PROVIDER_VALUES;
export const TASK_TYPES = TASK_TYPE_VALUES;
export const QUALITY_REQUIREMENTS = QUALITY_REQUIREMENT_VALUES;

export const WorkloadFieldProvenanceSchema = z.object({
  label: z.enum(FIELD_PROVENANCE_VALUES).default("explicit"),
  provider: z.enum(FIELD_PROVENANCE_VALUES).default("explicit"),
  modelSlug: z.enum(FIELD_PROVENANCE_VALUES).default("explicit"),
  monthlyRequests: z.enum(FIELD_PROVENANCE_VALUES).default("explicit"),
  avgInputTokens: z.enum(FIELD_PROVENANCE_VALUES).default("explicit"),
  avgOutputTokens: z.enum(FIELD_PROVENANCE_VALUES).default("explicit"),
  taskType: z.enum(FIELD_PROVENANCE_VALUES).default("explicit"),
  qualityRequirement: z.enum(FIELD_PROVENANCE_VALUES).default("explicit"),
  repeatedPrefixShare: z.enum(FIELD_PROVENANCE_VALUES).default("explicit"),
  batchEligibleShare: z.enum(FIELD_PROVENANCE_VALUES).default("explicit"),
});

export type WorkloadFieldProvenance = z.infer<
  typeof WorkloadFieldProvenanceSchema
>;

export function createDefaultFieldProvenance(
  status: FieldProvenanceStatus = "explicit",
): WorkloadFieldProvenance {
  return {
    label: status,
    provider: status,
    modelSlug: status,
    monthlyRequests: status,
    avgInputTokens: status,
    avgOutputTokens: status,
    taskType: status,
    qualityRequirement: status,
    repeatedPrefixShare: status,
    batchEligibleShare: status,
  };
}

export function deriveInferredFields(
  provenance?: Partial<Record<WorkloadProvenanceField, FieldProvenanceStatus>>,
): string[] {
  if (!provenance) return [];
  return Object.entries(provenance)
    .filter(([, status]) => status === "inferred" || status === "missing")
    .map(([field]) => field);
}

export const WorkloadLineSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  label: z
    .string()
    .trim()
    .min(1, "Give this workload line a short descriptive name.")
    .max(120, "Keep the line label under 120 characters."),
  provider: z.enum(PROVIDER_VALUES),
  modelSlug: z.string().trim().min(1, "Select a model.").max(100),
  monthlyRequests: z.coerce
    .number()
    .int("Monthly requests must be a whole number.")
    .min(1, "Requests per month must be at least 1.")
    .max(1_000_000_000, "Requests per month exceeds supported ceiling."),
  avgInputTokens: z.coerce
    .number()
    .int("Input tokens must be a whole number.")
    .min(1, "Average input tokens must be at least 1.")
    .max(1_000_000, "Average input tokens cannot exceed 1,000,000."),
  avgOutputTokens: z.coerce
    .number()
    .int("Output tokens must be a whole number.")
    .min(0, "Output tokens cannot be negative.")
    .max(200_000, "Average output tokens cannot exceed 200,000."),
  taskType: z.enum(TASK_TYPE_VALUES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENT_VALUES),
  repeatedPrefixShare: z.coerce
    .number()
    .min(0, "Repeated prefix share must be between 0% and 100%.")
    .max(1, "Repeated prefix share must be between 0% and 100%."),
  batchEligibleShare: z.coerce
    .number()
    .min(0, "Batch-eligible share must be between 0% and 100%.")
    .max(1, "Batch-eligible share must be between 0% and 100%."),
  cachedInputTokensMonthly: z.coerce
    .number()
    .int()
    .nonnegative()
    .optional(),
  latencySlaMs: z.coerce
    .number()
    .int()
    .min(50)
    .max(120_000)
    .nullable()
    .optional(),
  minContextTokens: z.coerce
    .number()
    .int()
    .min(1)
    .max(2_000_000)
    .nullable()
    .optional(),
  requiredModalities: z.array(z.enum(MODALITY_VALUES)).min(1).optional(),
  requireToolCalling: z.boolean().optional(),
  requireStructuredOutput: z.boolean().optional(),
  region: z.enum(REGION_VALUES).optional(),
  offPeakShare: z.coerce.number().min(0).max(1).optional(),
  tokenReductionShare: z.coerce.number().min(0).max(0.6).optional(),
  outputReductionShare: z.coerce.number().min(0).max(0.6).optional(),
  dataSource: z.enum(LINE_DATA_SOURCE_VALUES).optional(),
  inferredFields: z.array(z.string()).default([]),
  fieldProvenance: WorkloadFieldProvenanceSchema.optional(),
});

export type WorkloadLineInput = z.infer<typeof WorkloadLineSchema>;

export const WorkloadSubmissionSchema = z.object({
  intakeMode: z.enum(INTAKE_MODE_VALUES).default("manual"),
  currency: z.enum(CURRENCY_VALUES).default("USD").optional(),
  rankingObjective: z.enum(RANKING_OBJECTIVE_VALUES).default("best_cost_quality").optional(),
  rawPromptText: z
    .string()
    .trim()
    .max(2000, "Description must be 2,000 characters or fewer.")
    .optional(),
  lines: z
    .array(WorkloadLineSchema)
    .min(1, "Add at least one workload line.")
    .max(12, "Maximum of 12 workload lines per report."),
});

export type WorkloadSubmissionInput = z.infer<typeof WorkloadSubmissionSchema>;

export const PlainEnglishIntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(12, "Describe your workload in at least 12 characters.")
    .max(2000, "Plain-English description cannot exceed 2,000 characters."),
});

/**
 * Schema for untrusted LLM JSON output: allows null for missing numeric or
 * provider/model fields so the LLM is never forced to hallucinate numbers.
 */
export const ExtractedWorkloadLineSchema = z.object({
  label: z.string().trim().min(1).max(120),
  provider: z.enum(PROVIDER_VALUES).nullable(),
  modelSlug: z.string().trim().max(100).nullable(),
  monthlyRequests: z.number().int().min(1).max(1_000_000_000).nullable(),
  avgInputTokens: z.number().int().min(1).max(1_000_000).nullable(),
  avgOutputTokens: z.number().int().min(0).max(200_000).nullable(),
  taskType: z.enum(TASK_TYPE_VALUES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENT_VALUES).nullable(),
  repeatedPrefixShare: z.number().min(0).max(1).nullable(),
  batchEligibleShare: z.number().min(0).max(1).nullable(),
  fieldProvenance: WorkloadFieldProvenanceSchema,
});

export type ExtractedWorkloadLine = z.infer<typeof ExtractedWorkloadLineSchema>;

export const PlainEnglishIntakeOutputSchema = z.object({
  lines: z.array(ExtractedWorkloadLineSchema).min(1).max(8),
  notes: z.string().trim().max(400).default(""),
});

export type PlainEnglishIntakeOutput = z.infer<
  typeof PlainEnglishIntakeOutputSchema
>;
