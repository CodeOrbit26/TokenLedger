"use client";

import * as React from "react";
import { ArrowRight, Eraser, FileSpreadsheet, KeyRound, Loader2 } from "lucide-react";
import type { ExtractedWorkloadLine } from "@/lib/schemas/workload";
import { PersonalGeminiKeyPanel } from "@/components/settings/personal-gemini-key-panel";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { SpotlightSurface } from "@/components/ui/motion";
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
];

export interface ExtractionSummary {
  lines: ExtractedWorkloadLine[];
  notes: string;
}

export function PlainEnglishIntakePanel({
  description,
  onDescriptionChange,
  aiConfigured = true,
  isParsing,
  extractionResult,
  fallbackAlert,
  validationError,
  showImporter,
  onToggleImporter,
  importerSlot,
  onExtract,
  onClear,
  onContinue,
  onProceedExtracted,
  onPersonalKeyExtracted,
}: {
  description: string;
  onDescriptionChange: (value: string) => void;
  aiConfigured?: boolean;
  isParsing: boolean;
  extractionResult: ExtractionSummary | null;
  fallbackAlert: {
    variant: "info" | "success" | "warning" | "error";
    title: string;
    message: string;
    canUsePersonalKey?: boolean;
  } | null;
  validationError: string | null;
  showImporter: boolean;
  onToggleImporter: () => void;
  importerSlot?: React.ReactNode;
  onExtract: () => void;
  onClear: () => void;
  onContinue: () => void;
  onProceedExtracted: () => void;
  onPersonalKeyExtracted?: (result: ExtractionSummary) => void;
}) {
  const charCount = description.length;
  const trimmedCount = description.trim().length;
  const [showPersonalKey, setShowPersonalKey] = React.useState(false);

  return (
    <SpotlightSurface className="space-y-6 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-7">
      <div className="space-y-1.5">
        <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
          Describe your LLM usage
        </h2>
        <p className="text-sm text-[var(--text-muted)]">
          Explain your workloads in plain English to pre-fill fields automatically, or skip directly to provider selection. Unmentioned numbers stay marked Missing until you confirm them.
        </p>
        {!aiConfigured ? (
          <p className="rounded-xs border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-muted)]">
            Live AI extraction is unavailable in this environment (
            <span className="font-mono text-[var(--text-secondary)]">
              GEMINI_API_KEY
            </span>{" "}
            not configured on server). Example prompts, CSV/JSON/billing import, and manual entry remain available below.
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="plain-english-input"
            className="text-xs font-medium text-[var(--text-secondary)]"
          >
            Workload description
          </label>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="text-[var(--text-subtle)]">
              Example templates (optional):
            </span>
            {PLAIN_ENGLISH_EXAMPLES.map((example) => (
              <button
                key={example.label}
                type="button"
                onClick={() => onDescriptionChange(example.text)}
                className="cursor-pointer text-[var(--accent-text)] underline-offset-4 hover:underline"
              >
                {example.label}
              </button>
            ))}
          </div>
        </div>

        <Textarea
          id="plain-english-input"
          value={description}
          maxLength={2000}
          rows={4}
          hasError={Boolean(validationError)}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder={INTAKE_PLACEHOLDER}
          aria-describedby="plain-english-helper"
        />

        <div
          id="plain-english-helper"
          className="flex items-center justify-between text-xs text-[var(--text-subtle)]"
        >
          <span>
            {validationError ? (
              <span className="text-[var(--danger)]">{validationError}</span>
            ) : (
              "At least 12 characters for AI parsing, or leave empty to set up manually."
            )}
          </span>
          <span
            className="font-mono tabular-nums"
            data-testid="intake-char-counter"
          >
            {charCount}/2000
          </span>
        </div>
      </div>

      {trimmedCount > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isParsing || trimmedCount < 12}
            onClick={onExtract}
          >
            {isParsing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Extracting...
              </>
            ) : (
              "Extract structured workloads"
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isParsing}
            onClick={onClear}
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </Button>
        </div>
      ) : null}

      {fallbackAlert ? (
        <div className="space-y-3">
          <Alert variant={fallbackAlert.variant} title={fallbackAlert.title}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span>{fallbackAlert.message}</span>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {fallbackAlert.canUsePersonalKey ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowPersonalKey((prev) => !prev)}
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    Use your own Gemini API key
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onContinue}
                >
                  Continue manually
                </Button>
              </div>
            </div>
          </Alert>

          {showPersonalKey && fallbackAlert.canUsePersonalKey ? (
            <PersonalGeminiKeyPanel
              compact
              sharedAiConfigured={aiConfigured}
              descriptionOverride={description}
              onClose={() => setShowPersonalKey(false)}
              onExtracted={(result) => {
                setShowPersonalKey(false);
                onPersonalKeyExtracted?.(result);
              }}
            />
          ) : null}
        </div>
      ) : null}

      {extractionResult ? (
        <div className="space-y-3 rounded-sm border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Extracted {extractionResult.lines.length} workload{" "}
                {extractionResult.lines.length === 1 ? "line" : "lines"}
              </p>
              {extractionResult.notes ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {extractionResult.notes}
                </p>
              ) : null}
            </div>
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={onProceedExtracted}
            >
              Review extracted fields
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}

      <div className="border-t border-[var(--border-subtle)] pt-4">
        <button
          type="button"
          onClick={onToggleImporter}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
          {showImporter
            ? "Hide CSV / JSON / Billing importer"
            : "Or import CSV, JSON, billing export, or read-only usage API"}
        </button>

        {showImporter && importerSlot ? (
          <div className="mt-4">{importerSlot}</div>
        ) : null}
      </div>

      <div className="flex items-center justify-end border-t border-[var(--border-default)] pt-5">
        <Button type="button" variant="accent" onClick={onContinue} disabled={isParsing}>
          {trimmedCount >= 12 && !extractionResult && !fallbackAlert
            ? "Extract & Continue"
            : "Continue"}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </SpotlightSurface>
  );
}
