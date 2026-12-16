import { z } from "zod";

export const SPEND_BANDS = [
  "under_500",
  "500_to_2500",
  "2500_to_10000",
  "10000_to_50000",
  "over_50000",
] as const;

export const LeadCaptureSchema = z.object({
  reportPublicId: z.string().trim().min(4).max(64),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid work or personal email address.")
    .max(254),
  companyName: z
    .string()
    .trim()
    .max(120, "Company name must be 120 characters or fewer.")
    .optional()
    .or(z.literal("")),
  role: z
    .string()
    .trim()
    .max(80, "Role must be 80 characters or fewer.")
    .optional()
    .or(z.literal("")),
  monthlySpendBand: z.enum(SPEND_BANDS).optional(),
  alertOptIn: z.boolean().default(false),
  consultationRequested: z.boolean().default(false),
  website: z.string().max(0, "Spam check failed.").optional().default(""),
});

export type LeadCaptureInput = z.infer<typeof LeadCaptureSchema>;
