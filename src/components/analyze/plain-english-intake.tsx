"use client";

import * as React from "react";
import { ArrowRight, Eraser, Loader2, Sparkles } from "lucide-react";
import type { ExtractedWorkloadLine } from "@/lib/schemas/workload";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

export const INTAKE_PLACEHOLDER =
  "We use GPT-class models for our customer support bot, processing around 40,000 conversations per month. We also classify approximately 200,000 support tickets every night.";

export const PLAIN_ENGLISH_EXAMPLES: Array<{ label: string; text: string }> = [
  {
    label: "Support Bot + Nightly Classification",
    text: "We use GPT-class models for our customer support bot, processing around 40,000 conversations per month with a long shared system prompt. We also classify approximately 200,000 support tickets every night.",
  },
  {
    label: "Claude Coding + Gemini RAG",
    text: "Our engineering team runs Claude Opus 5.5 for about 25,000 PR code reviews a month (roughly 6,000 input tokens and 850 output tokens) plus 120,000 internal docs Q&A queries on Gemini 4 Carbon.",
  },
  {
    label: "Customer Triage & Summaries",
    text: "We process 90,000 inbound emails per month using GPT-4o to summarize threads (~2,500 input tokens, ~350 output tokens) and can defer 80% of batch digests up to 24 hours.",
  },
];

export interface ExtractionSummary {
  lines: ExtractedWorkloadLine[];
  notes: string;
}

export function PlainEnglishIntakePanel({
  description,
  onDescriptionChange,
  isParsing,
  extractionResult,
  fallbackAlert,
  onExtract,
  onClear,
  onSkipToManual,
  onProceedToReview,
}: {
  description: string;
  onDescriptionChange: (value: string) => void;
  isParsing: boolean;
  extractionResult: ExtractionSummary | null;
  fallbackAlert: {
    variant: "info" | "success" | "warning" | "error";
    title: string;
    message: string;
  } | null;
  onExtract: () => void;
  onClear: () => void;
  onSkipToManual: () => void;
  onProceedToReview: () => void;
}) {
  const charCount = description.length;
  const trimmedCount = description.trim().length;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="accent">Step 1 · Natural-Language Intake (Optional)</Badge>
          <span className="font-mono text-xs text-slate-500">
            AI extracts fields only · Math stays deterministic
          </span>
        </div>
        <CardTitle className="mt-1">
          Describe your LLM workload in plain English
        </CardTitle>
        <CardDescription>
          Mention models, monthly volume, repeated prompts, or batch timing. Any
          omitted token counts stay visibly marked as{" "}
          <strong>Missing</strong>—we never silently invent numbers.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <div>
          <p className="mb-2 text-xs font-medium text-slate-600">
            Insert an example description (optional — not treated as your data
            until clicked):
          </p>
          <div className="flex flex-wrap gap-2">
            {PLAIN_ENGLISH_EXAMPLES.map((example) => (
              <Button
                key={example.label}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onDescriptionChange(example.text)}
              >
                {example.label}
              </Button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="plain-english-input"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Workload description
          </label>
          <Textarea
            id="plain-english-input"
            value={description}
            maxLength={2000}
            rows={4}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder={INTAKE_PLACEHOLDER}
            aria-describedby="plain-english-helper"
          />
          <div
            id="plain-english-helper"
            className="mt-1.5 flex items-center justify-between text-xs text-slate-500"
          >
            <span>
              Minimum 12 characters for AI extraction, or skip directly to
              structured selection.
            </span>
            <span
              className="font-mono tabular-nums"
              data-testid="intake-char-counter"
            >
              {charCount}/2000
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="accent"
            disabled={isParsing || trimmedCount < 12}
            onClick={onExtract}
          >
            {isParsing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Extracting workload...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Extract structured workloads
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            disabled={charCount === 0 || isParsing}
            onClick={onClear}
          >
            <Eraser className="h-4 w-4" aria-hidden="true" />
            Clear
          </Button>

          <Button type="button" variant="ghost" onClick={onSkipToManual}>
            Skip to manual setup
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {fallbackAlert ? (
          <Alert variant={fallbackAlert.variant} title={fallbackAlert.title}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span>{fallbackAlert.message}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onSkipToManual}
                className="shrink-0"
              >
                Continue manually
              </Button>
            </div>
          </Alert>
        ) : null}

        {extractionResult ? (
          <div className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/40 p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-[#0b1526]">
                  Extracted {extractionResult.lines.length} workload{" "}
                  {extractionResult.lines.length === 1 ? "line" : "lines"}
                </p>
                {extractionResult.notes ? (
                  <p className="text-xs text-slate-600">
                    {extractionResult.notes}
                  </p>
                ) : null}
              </div>
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={onProceedToReview}
              >
                Review &amp; complete extracted fields
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {extractionResult.lines.map((line, idx) => {
                const entries = Object.entries(line.fieldProvenance);
                const explicitCount = entries.filter(
                  ([, s]) => s === "explicit",
                ).length;
                const inferredCount = entries.filter(
                  ([, s]) => s === "inferred",
                ).length;
                const missingFields = entries
                  .filter(([, s]) => s === "missing")
                  .map(([k]) => k);

                return (
                  <div
                    key={`${line.label}-${idx}`}
                    className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                  >
                    <p className="font-semibold text-[#0b1526]">{line.label}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge variant="emerald">{explicitCount} provided</Badge>
                      <Badge variant="accent">{inferredCount} inferred</Badge>
                      {missingFields.length > 0 ? (
                        <Badge variant="warning">
                          {missingFields.length} missing
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
