import { z } from "zod";
import {
  PROVIDER_VALUES,
  QUALITY_REQUIREMENT_VALUES,
  TASK_TYPE_VALUES,
} from "@/lib/schemas/workload-constants";

export * from "@/lib/schemas/workload-constants";

export const PROVIDERS = PROVIDER_VALUES;
export const TASK_TYPES = TASK_TYPE_VALUES;
export const QUALITY_REQUIREMENTS = QUALITY_REQUIREMENT_VALUES;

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
  inferredFields: z.array(z.string()).default([]),
});

export type WorkloadLineInput = z.infer<typeof WorkloadLineSchema>;

export const WorkloadSubmissionSchema = z.object({
  intakeMode: z.enum(["manual", "plain_english"]).default("manual"),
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

export const PlainEnglishIntakeOutputSchema = z.object({
  lines: z.array(WorkloadLineSchema).min(1).max(8),
  notes: z.string().trim().max(400).default(""),
});

export type PlainEnglishIntakeOutput = z.infer<
  typeof PlainEnglishIntakeOutputSchema
>;
