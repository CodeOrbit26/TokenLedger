"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Loader2,
  Plus,
  RotateCcw,
} from "lucide-react";
import { formatCurrencyAmount } from "@/lib/engine/fx";
import {
  classifyIntakeClientException,
  classifyIntakeHttpResponse,
} from "@/lib/intake/parse-response";
import { computeDraftTelemetry } from "@/lib/reports/summary-helpers";
import { EXAMPLE_WORKLOAD_PRESETS } from "@/lib/reports/sample-workloads";
import {
  createDefaultFieldProvenance,
  CURRENCY_VALUES,
  deriveInferredFields,
  PROVIDER_LABELS,
  RANKING_OBJECTIVE_VALUES,
  WorkloadSubmissionSchema,
  type ExtractedWorkloadLine,
  type IntakeMode,
  type ProviderId,
  type RankingObjective,
  type SupportedCurrency,
  type WorkloadLineInput,
  type WorkloadSubmissionInput,
} from "@/lib/schemas/workload";
import {
  AnalysisStepper,
  WIZARD_STEPS,
  type WizardStepId,
} from "@/components/analyze/analysis-stepper";
import {
  PlainEnglishIntakePanel,
  type ExtractionSummary,
} from "@/components/analyze/plain-english-intake";
import { ProviderModelSelector } from "@/components/analyze/provider-model-selector";
import { ReviewAssumptionsPanel } from "@/components/analyze/review-assumptions-panel";
import { WorkloadImportPanel } from "@/components/analyze/workload-import-panel";
import {
  validateDraftLine,
  WorkloadLineCard,
  type DraftWorkloadLine,
} from "@/components/analyze/workload-line-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AnimatedNumber, SpotlightSurface } from "@/components/ui/motion";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";

const DRAFT_STORAGE_KEY = "tokenledger_analyze_draft_v2";

function nextLineId(): string {
  return `line_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function createBlankLine(): DraftWorkloadLine {
  return {
    id: nextLineId(),
    label: "",
    provider: "openai",
    modelSlug: "gpt-4o",
    monthlyRequests: null,
    avgInputTokens: null,
    avgOutputTokens: null,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: null,
    batchEligibleShare: null,
    region: "global",
    offPeakShare: 0,
    fieldProvenance: createDefaultFieldProvenance("explicit"),
  };
}

function fromSubmissionLinesToDraftLines(
  rawLines: readonly WorkloadLineInput[],
): DraftWorkloadLine[] {
  return rawLines.map((line, index) => ({
    id: line.id ?? `preset_${index}_${nextLineId()}`,
    label: line.label,
    provider: line.provider,
    modelSlug: line.modelSlug,
    monthlyRequests: line.monthlyRequests,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchEligibleShare: line.batchEligibleShare,
    region: line.region ?? "global",
    offPeakShare: line.offPeakShare ?? 0,
    latencySlaMs: line.latencySlaMs ?? null,
    minContextTokens: line.minContextTokens ?? null,
    requireToolCalling: line.requireToolCalling ?? false,
    requireStructuredOutput: line.requireStructuredOutput ?? false,
    tokenReductionShare: line.tokenReductionShare ?? 0,
    outputReductionShare: line.outputReductionShare ?? 0,
    dataSource: line.dataSource,
    fieldProvenance:
      line.fieldProvenance ?? createDefaultFieldProvenance("explicit"),
  }));
}

function fromExtractedToDraftLines(
  lines: ExtractedWorkloadLine[],
): DraftWorkloadLine[] {
  return lines.map((line, index) => ({
    id: `ai_${index}_${nextLineId()}`,
    label: line.label,
    provider: line.provider ?? "openai",
    modelSlug: line.modelSlug ?? "gpt-4o",
    monthlyRequests: line.monthlyRequests,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement ?? "good_enough",
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchEligibleShare: line.batchEligibleShare,
    region: "global",
    offPeakShare: 0,
    fieldProvenance: line.fieldProvenance,
  }));
}

interface PersistedDraftState {
  activeStep: WizardStepId;
  intakeMode: IntakeMode;
  currency: SupportedCurrency;
  rankingObjective: RankingObjective;
  plainDescription: string;
  lines: DraftWorkloadLine[];
  activeProviderLineIndex: number;
  expandedIds: string[];
  confirmedReview: boolean;
}

function getInitialDraftState(): PersistedDraftState {
  const firstLine = createBlankLine();
  const fallback: PersistedDraftState = {
    activeStep: "describe",
    intakeMode: "manual",
    currency: "USD",
    rankingObjective: "best_cost_quality",
    plainDescription: "",
    lines: [firstLine],
    activeProviderLineIndex: 0,
    expandedIds: [firstLine.id],
    confirmedReview: false,
  };

  if (typeof window === "undefined") {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedDraftState>;
    if (!Array.isArray(parsed.lines) || parsed.lines.length === 0) {
      return fallback;
    }

    const validStepIds = new Set(WIZARD_STEPS.map((s) => s.id));
    const safeLines = parsed.lines.map((item) => ({
      ...createBlankLine(),
      ...item,
      id: item.id || nextLineId(),
      fieldProvenance:
        item.fieldProvenance ?? createDefaultFieldProvenance("explicit"),
    }));

    return {
      activeStep:
        parsed.activeStep && validStepIds.has(parsed.activeStep)
          ? parsed.activeStep
          : "describe",
      intakeMode: parsed.intakeMode ?? "manual",
      currency: CURRENCY_VALUES.includes(parsed.currency as SupportedCurrency)
        ? (parsed.currency as SupportedCurrency)
        : "USD",
      rankingObjective: RANKING_OBJECTIVE_VALUES.includes(
        parsed.rankingObjective as RankingObjective,
      )
        ? (parsed.rankingObjective as RankingObjective)
        : "best_cost_quality",
      plainDescription:
        typeof parsed.plainDescription === "string"
          ? parsed.plainDescription
          : "",
      lines: safeLines,
      activeProviderLineIndex: Math.min(
        safeLines.length - 1,
        Math.max(0, Number(parsed.activeProviderLineIndex) || 0),
      ),
      expandedIds: Array.isArray(parsed.expandedIds)
        ? parsed.expandedIds
        : [safeLines[0]!.id],
      confirmedReview: Boolean(parsed.confirmedReview),
    };
  } catch {
    return fallback;
  }
}

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function WorkloadWorkbench({
  aiIntakeConfigured = true,
}: {
  aiIntakeConfigured?: boolean;
}) {
  const isClient = useIsClient();

  if (!isClient) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-7 w-full rounded-sm" />
        <Skeleton className="h-72 w-full rounded-md" />
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={150}>
      <WorkloadWorkbenchInner aiIntakeConfigured={aiIntakeConfigured} />
    </TooltipProvider>
  );
}

function WorkloadWorkbenchInner({
  aiIntakeConfigured,
}: {
  aiIntakeConfigured: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [state, setState] = React.useState<PersistedDraftState>(
    getInitialDraftState,
  );
  const [showImporters, setShowImporters] = React.useState(false);
  const [isParsingAi, setIsParsingAi] = React.useState(false);
  const [extractionResult, setExtractionResult] =
    React.useState<ExtractionSummary | null>(null);
  const [fallbackAlert, setFallbackAlert] = React.useState<{
    variant: "info" | "success" | "warning" | "error";
    title: string;
    message: string;
    canUsePersonalKey?: boolean;
  } | null>(null);
  const [step1Error, setStep1Error] = React.useState<string | null>(null);
  const [step3Banner, setStep3Banner] = React.useState<string | null>(null);
  const [step4ConfirmError, setStep4ConfirmError] = React.useState<string | null>(null);
  const [showLineErrors, setShowLineErrors] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [calcStage, setCalcStage] = React.useState<
    "idle" | "validating" | "computing" | "navigating"
  >("idle");

  React.useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota restrictions.
    }
  }, [state]);

  const lineValidations = React.useMemo(
    () => state.lines.map((line) => validateDraftLine(line)),
    [state.lines],
  );
  const allLinesValid = lineValidations.every((v) => v.valid);
  const providersValid = state.lines.every((l) => Boolean(l.provider && l.modelSlug));

  // Highest step the user has legitimately unlocked via completed steps
  const maxReachableIndex = React.useMemo(() => {
    if (!providersValid) return 1;
    if (!allLinesValid) return 2;
    if (!state.confirmedReview) return 3;
    return 4;
  }, [providersValid, allLinesValid, state.confirmedReview]);

  const telemetry = React.useMemo(
    () =>
      computeDraftTelemetry(
        state.lines.map((l) => ({
          monthlyRequests: l.monthlyRequests,
          avgInputTokens: l.avgInputTokens,
          avgOutputTokens: l.avgOutputTokens,
          modelSlug: l.modelSlug,
          region: l.region,
          offPeakShare: l.offPeakShare,
        })),
        lineValidations.map((v) => v.valid),
      ),
    [state.lines, lineValidations],
  );

  function goToStep(step: WizardStepId) {
    setStep1Error(null);
    setStep3Banner(null);
    setStep4ConfirmError(null);
    setState((prev) => ({ ...prev, activeStep: step }));
  }

  async function runAiExtraction(): Promise<boolean> {
    setStep1Error(null);
    const trimmed = state.plainDescription.trim();
    if (trimmed.length > 0 && trimmed.length < 12) {
      setStep1Error(
        "Enter at least 12 characters to extract workloads, or clear the field to configure manually.",
      );
      return false;
    }
    if (trimmed.length === 0) return false;

    setIsParsingAi(true);
    setFallbackAlert(null);
    setExtractionResult(null);

    let response: Response;
    let rawBody: string;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 22_000);

    try {
      response = await fetch("/api/intake/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: state.plainDescription }),
        signal: controller.signal,
      });
      rawBody = await response.text();
    } catch (error) {
      setFallbackAlert(classifyIntakeClientException(error));
      setIsParsingAi(false);
      return false;
    } finally {
      window.clearTimeout(timeoutId);
    }

    const outcome = classifyIntakeHttpResponse({
      ok: response.ok,
      status: response.status,
      rawBody,
    });

    if (!outcome.ok) {
      setFallbackAlert(outcome.alert);
      setIsParsingAi(false);
      return false;
    }

    try {
      const mapped = fromExtractedToDraftLines(outcome.lines);
      setExtractionResult({
        lines: outcome.lines,
        notes: outcome.notes,
      });
      setShowLineErrors(true);
      setState((prev) => ({
        ...prev,
        intakeMode: "plain_english",
        lines: mapped,
        activeProviderLineIndex: 0,
        expandedIds: mapped.map((m) => m.id),
        confirmedReview: false,
      }));
      pushToast({
        title: `Extracted ${mapped.length} workload line(s)`,
        description: "Review inferred and missing values before calculating.",
        variant: "success",
      });
      return true;
    } catch (error) {
      setFallbackAlert(classifyIntakeClientException(error));
      return false;
    } finally {
      setIsParsingAi(false);
    }
  }

  async function handleStep1Continue() {
    const trimmed = state.plainDescription.trim();
    if (trimmed.length > 0 && trimmed.length < 12) {
      setStep1Error(
        "Enter at least 12 characters to extract workloads, or clear the field to configure manually.",
      );
      return;
    }

    if (trimmed.length >= 12 && !extractionResult && !fallbackAlert) {
      const ok = await runAiExtraction();
      if (ok) {
        // Stay briefly on extracted preview or proceed cleanly into Step 3 if user clicks Review
        return;
      }
      // If fallback appeared cleanly, user sees it right inline and can click Continue manually
      return;
    }

    goToStep(extractionResult ? "details" : "provider");
  }

  function handleStep2Continue() {
    if (!providersValid) return;
    goToStep("details");
  }

  function handleStep3Continue() {
    setShowLineErrors(true);
    if (!allLinesValid) {
      const invalidIds = state.lines
        .filter((_, idx) => !lineValidations[idx]?.valid)
        .map((l) => l.id);
      setState((prev) => ({
        ...prev,
        expandedIds: Array.from(new Set([...prev.expandedIds, ...invalidIds])),
      }));
      setStep3Banner(
        "Complete all highlighted required fields (name, requests, input/output tokens) before continuing.",
      );
      return;
    }
    setStep3Banner(null);
    goToStep("review");
  }

  function handleStep4Continue() {
    if (!allLinesValid) {
      goToStep("details");
      return;
    }
    if (!state.confirmedReview) {
      setStep4ConfirmError(
        "Check the confirmation box above to confirm your workload assumptions.",
      );
      return;
    }
    setStep4ConfirmError(null);
    goToStep("calculate");
  }

  function applyExamplePreset(
    submission: WorkloadSubmissionInput,
    title: string,
  ) {
    const nextLines = fromSubmissionLinesToDraftLines(submission.lines);
    setFallbackAlert(null);
    setStep3Banner(null);
    setExtractionResult(null);
    setShowLineErrors(false);
    setState((prev) => ({
      ...prev,
      intakeMode: "manual",
      lines: nextLines,
      activeProviderLineIndex: 0,
      expandedIds: nextLines.map((l) => l.id),
      confirmedReview: false,
      activeStep: "details",
    }));
    pushToast({
      title: `Loaded preset: ${title}`,
      description: "Adjust volumes to reflect your actual usage before continuing.",
      variant: "default",
    });
  }

  function handleImportedWorkloads(imported: {
    lines: readonly WorkloadLineInput[];
    intakeMode: IntakeMode;
    currency?: SupportedCurrency;
    rankingObjective?: RankingObjective;
    warnings: readonly string[];
    summaryLabel: string;
  }) {
    const draftLines = fromSubmissionLinesToDraftLines(imported.lines);
    setFallbackAlert(null);
    setStep3Banner(
      imported.warnings[0] ??
        `Imported ${draftLines.length} endpoint(s) via ${imported.summaryLabel}. Verify task types before continuing.`,
    );
    setExtractionResult(null);
    setShowLineErrors(false);
    setShowImporters(false);
    setState((prev) => ({
      ...prev,
      intakeMode: imported.intakeMode,
      currency: imported.currency ?? prev.currency,
      rankingObjective: imported.rankingObjective ?? prev.rankingObjective,
      lines: draftLines,
      activeProviderLineIndex: 0,
      expandedIds: draftLines.map((l) => l.id),
      confirmedReview: false,
      activeStep: "details",
    }));
  }

  function resetDraft() {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    const blank = createBlankLine();
    setExtractionResult(null);
    setFallbackAlert(null);
    setStep1Error(null);
    setStep3Banner(null);
    setStep4ConfirmError(null);
    setShowLineErrors(false);
    setSubmitError(null);
    setState({
      activeStep: "describe",
      intakeMode: "manual",
      currency: "USD",
      rankingObjective: "best_cost_quality",
      plainDescription: "",
      lines: [blank],
      activeProviderLineIndex: 0,
      expandedIds: [blank.id],
      confirmedReview: false,
    });
    pushToast({ title: "Draft reset", variant: "default" });
  }

  function addWorkloadLine() {
    const fresh = createBlankLine();
    setState((prev) => ({
      ...prev,
      lines: [...prev.lines, fresh],
      expandedIds: [...prev.expandedIds, fresh.id],
      confirmedReview: false,
    }));
  }

  function duplicateWorkloadLine(index: number) {
    const source = state.lines[index];
    if (!source) return;
    const copy: DraftWorkloadLine = {
      ...source,
      id: nextLineId(),
      label: source.label.trim() ? `${source.label} (Copy)` : "",
      fieldProvenance: { ...source.fieldProvenance },
    };
    setState((prev) => {
      const next = [...prev.lines];
      next.splice(index + 1, 0, copy);
      return {
        ...prev,
        lines: next,
        expandedIds: [...prev.expandedIds, copy.id],
        confirmedReview: false,
      };
    });
  }

  function removeWorkloadLine(index: number) {
    if (state.lines.length <= 1) return;
    setState((prev) => {
      const removed = prev.lines[index];
      const next = prev.lines.filter((_, i) => i !== index);
      return {
        ...prev,
        lines: next,
        activeProviderLineIndex: Math.min(
          next.length - 1,
          prev.activeProviderLineIndex,
        ),
        expandedIds: removed
          ? prev.expandedIds.filter((id) => id !== removed.id)
          : prev.expandedIds,
        confirmedReview: false,
      };
    });
  }

  function updateWorkloadLine(index: number, updated: DraftWorkloadLine) {
    setState((prev) => ({
      ...prev,
      lines: prev.lines.map((item, i) => (i === index ? updated : item)),
      confirmedReview: false,
    }));
  }

  function toggleLineExpanded(id: string) {
    setState((prev) => ({
      ...prev,
      expandedIds: prev.expandedIds.includes(id)
        ? prev.expandedIds.filter((item) => item !== id)
        : [...prev.expandedIds, id],
    }));
  }

  async function handleCalculateReport() {
    setShowLineErrors(true);
    setSubmitError(null);

    if (!allLinesValid) {
      goToStep("details");
      return;
    }

    if (!state.confirmedReview) {
      goToStep("review");
      return;
    }

    const submissionPayload: WorkloadSubmissionInput = {
      intakeMode: state.intakeMode,
      currency: state.currency,
      rankingObjective: state.rankingObjective,
      rawPromptText:
        state.intakeMode === "plain_english" && state.plainDescription.trim()
          ? state.plainDescription.trim()
          : undefined,
      lines: state.lines.map((line) => ({
        id: line.id,
        label: line.label.trim(),
        provider: line.provider,
        modelSlug: line.modelSlug,
        monthlyRequests: Number(line.monthlyRequests),
        avgInputTokens: Number(line.avgInputTokens),
        avgOutputTokens: Number(line.avgOutputTokens),
        taskType: line.taskType,
        qualityRequirement: line.qualityRequirement,
        repeatedPrefixShare: Number(line.repeatedPrefixShare ?? 0),
        batchEligibleShare: Number(line.batchEligibleShare ?? 0),
        region: line.region,
        offPeakShare: line.offPeakShare,
        latencySlaMs: line.latencySlaMs,
        minContextTokens: line.minContextTokens,
        requireToolCalling: line.requireToolCalling,
        requireStructuredOutput: line.requireStructuredOutput,
        tokenReductionShare: line.tokenReductionShare,
        outputReductionShare: line.outputReductionShare,
        dataSource: line.dataSource,
        inferredFields: deriveInferredFields(line.fieldProvenance),
        fieldProvenance: line.fieldProvenance,
      })),
    };

    const parsed = WorkloadSubmissionSchema.safeParse(submissionPayload);
    if (!parsed.success) {
      setSubmitError(
        parsed.error.issues[0]?.message ?? "Check workload validation errors.",
      );
      return;
    }

    setIsSubmitting(true);
    setCalcStage("validating");
    try {
      setCalcStage("computing");
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json()) as {
        report?: { publicId: string };
        shareEditToken?: string;
        error?: { message?: string };
      };

      if (!response.ok || !payload.report?.publicId) {
        setSubmitError(
          payload.error?.message ??
            "Could not calculate optimization report. Your inputs remain preserved.",
        );
        setCalcStage("idle");
        return;
      }

      if (payload.shareEditToken) {
        try {
          window.sessionStorage.setItem(
            `tokenledger_share_token_${payload.report.publicId}`,
            payload.shareEditToken,
          );
        } catch {
          // Ignore storage restrictions.
        }
      }

      setCalcStage("navigating");
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      router.push(`/results/${payload.report.publicId}`);
    } catch {
      setSubmitError(
        "Temporary network failure while saving your report. Click Calculate again to retry.",
      );
      setCalcStage("idle");
    } finally {
      setIsSubmitting(false);
    }
  }

  const activeProviderLine =
    state.lines[state.activeProviderLineIndex] ?? state.lines[0]!;
  const isDirty =
    state.plainDescription.trim().length > 0 ||
    state.lines.length > 1 ||
    state.lines[0]!.label.trim().length > 0 ||
    state.lines[0]?.monthlyRequests !== null ||
    state.lines[0]?.avgInputTokens !== null ||
    state.lines[0]?.avgOutputTokens !== null ||
    state.lines[0]?.repeatedPrefixShare !== null ||
    state.lines[0]?.batchEligibleShare !== null ||
    state.lines[0]?.modelSlug !== "gpt-4o";

  return (
    <div className="space-y-6">
      <AnalysisStepper
        activeStep={state.activeStep}
        maxReachableIndex={maxReachableIndex}
        onSelectStep={goToStep}
        rightSlot={
          <div className="flex items-center gap-3 text-xs">
            {telemetry.baselineUsd > 0 ? (
              <span className="font-mono text-[var(--text-secondary)]">
                Baseline:{" "}
                <AnimatedNumber
                  value={telemetry.baselineUsd}
                  format={(n) => `${formatCurrencyAmount(n, state.currency, 2)}/mo`}
                />
              </span>
            ) : null}
            {isDirty ? (
              <button
                type="button"
                onClick={resetDraft}
                className="inline-flex cursor-pointer items-center gap-1 text-[var(--text-subtle)] hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
            ) : null}
          </div>
        }
      />

      {/* Focused Single-Step Surface */}
      <div key={state.activeStep} className="animate-step-in">
        {state.activeStep === "describe" ? (
          <PlainEnglishIntakePanel
            aiConfigured={aiIntakeConfigured}
            description={state.plainDescription}
            onDescriptionChange={(text) => {
              setStep1Error(null);
              setFallbackAlert(null);
              setExtractionResult(null);
              setState((prev) => ({ ...prev, plainDescription: text }));
            }}
            isParsing={isParsingAi}
            extractionResult={extractionResult}
            fallbackAlert={fallbackAlert}
            validationError={step1Error}
            showImporter={showImporters}
            onToggleImporter={() => setShowImporters((v) => !v)}
            importerSlot={<WorkloadImportPanel onImported={handleImportedWorkloads} />}
            onExtract={() => void runAiExtraction()}
            onClear={() => {
              setExtractionResult(null);
              setFallbackAlert(null);
              setStep1Error(null);
              setState((prev) => ({ ...prev, plainDescription: "" }));
            }}
            onContinue={() => {
              if (fallbackAlert) {
                goToStep("provider");
              } else {
                void handleStep1Continue();
              }
            }}
            onProceedExtracted={() => goToStep("details")}
            onPersonalKeyExtracted={(result) => {
              const mapped = fromExtractedToDraftLines(result.lines);
              setFallbackAlert(null);
              setExtractionResult(result);
              setShowLineErrors(true);
              setState((prev) => ({
                ...prev,
                intakeMode: "plain_english",
                lines: mapped,
                activeProviderLineIndex: 0,
                expandedIds: mapped.map((m) => m.id),
                confirmedReview: false,
              }));
              pushToast({
                title: `Extracted ${mapped.length} workload line(s)`,
                description:
                  "Personal key cleared from memory. Review extracted fields before calculating.",
                variant: "success",
              });
            }}
          />
        ) : null}

        {state.activeStep === "provider" ? (
          <SpotlightSurface className="space-y-6 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                  Select providers &amp; current models
                </h2>
                <p className="text-sm text-[var(--text-muted)]">
                  Choose the provider and model currently serving{" "}
                  <span className="text-[var(--text-primary)]">
                    {activeProviderLine.label || "this workload"}
                  </span>
                  .
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  const fresh = createBlankLine();
                  setState((prev) => ({
                    ...prev,
                    lines: [...prev.lines, fresh],
                    activeProviderLineIndex: prev.lines.length,
                    expandedIds: [...prev.expandedIds, fresh.id],
                    confirmedReview: false,
                  }));
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add endpoint
              </Button>
            </div>

            {state.lines.length > 1 ? (
              <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-4">
                {state.lines.map((line, idx) => (
                  <button
                    key={line.id}
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        activeProviderLineIndex: idx,
                      }))
                    }
                    className={
                      idx === state.activeProviderLineIndex
                        ? "cursor-pointer rounded-sm border border-[var(--accent-text)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--text-primary)]"
                        : "cursor-pointer rounded-sm border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }
                  >
                    #{idx + 1}: {line.label || "Untitled"}
                  </button>
                ))}
              </div>
            ) : null}

            <ProviderModelSelector
              selectedProvider={activeProviderLine.provider}
              selectedModelSlug={activeProviderLine.modelSlug}
              onSelectProvider={(provider: ProviderId, defaultModelSlug) => {
                updateWorkloadLine(state.activeProviderLineIndex, {
                  ...activeProviderLine,
                  provider,
                  modelSlug: defaultModelSlug,
                  fieldProvenance: {
                    ...activeProviderLine.fieldProvenance,
                    provider: "explicit",
                    modelSlug: "explicit",
                  },
                });
              }}
              onSelectModel={(modelSlug) => {
                updateWorkloadLine(state.activeProviderLineIndex, {
                  ...activeProviderLine,
                  modelSlug,
                  fieldProvenance: {
                    ...activeProviderLine.fieldProvenance,
                    modelSlug: "explicit",
                  },
                });
              }}
            />

            <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={() => goToStep("describe")}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>
              <Button
                type="button"
                variant="accent"
                disabled={!providersValid}
                onClick={handleStep2Continue}
              >
                Continue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </SpotlightSurface>
        ) : null}

        {state.activeStep === "details" ? (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                  Configure workloads
                </h2>
                <p className="text-sm text-[var(--text-muted)]">
                  Specify monthly requests, average input/output tokens, and caching or batch eligibility.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <details className="relative">
                  <summary className="cursor-pointer list-none rounded-sm border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                    Load sample preset
                  </summary>
                  <div className="absolute right-0 z-20 mt-1.5 w-60 rounded-sm border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 shadow-xl">
                    {EXAMPLE_WORKLOAD_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          applyExamplePreset(preset.submission, preset.title)
                        }
                        className="block w-full cursor-pointer rounded-xs px-2.5 py-1.5 text-left text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
                      >
                        {preset.title}
                      </button>
                    ))}
                  </div>
                </details>
                <Button type="button" variant="outline" size="sm" onClick={addWorkloadLine}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add workload line
                </Button>
              </div>
            </div>

            {step3Banner ? (
              <Alert variant="warning" title="Check workload configuration">
                {step3Banner}
              </Alert>
            ) : null}

            <div className="space-y-4">
              {state.lines.map((line, index) => (
                <WorkloadLineCard
                  key={line.id}
                  index={index}
                  line={line}
                  currency={state.currency}
                  expanded={state.expandedIds.includes(line.id)}
                  canRemove={state.lines.length > 1}
                  showValidationErrors={showLineErrors}
                  onToggleExpand={() => toggleLineExpanded(line.id)}
                  onChange={(next) => {
                    setStep3Banner(null);
                    updateWorkloadLine(index, next);
                  }}
                  onDuplicate={() => duplicateWorkloadLine(index)}
                  onRemove={() => removeWorkloadLine(index)}
                />
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={() => goToStep("provider")}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>
              <Button type="button" variant="accent" onClick={handleStep3Continue}>
                Continue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}

        {state.activeStep === "review" ? (
          <div className="space-y-5">
            <ReviewAssumptionsPanel
              lines={state.lines}
              currency={state.currency}
              rankingObjective={state.rankingObjective}
              onCurrencyChange={(c) => setState((prev) => ({ ...prev, currency: c }))}
              onObjectiveChange={(obj) =>
                setState((prev) => ({ ...prev, rankingObjective: obj }))
              }
              confirmed={state.confirmedReview}
              confirmError={step4ConfirmError}
              onConfirmedChange={(checked) => {
                setStep4ConfirmError(null);
                setState((prev) => ({ ...prev, confirmedReview: checked }));
              }}
              onEditWorkloads={() => goToStep("details")}
              onEditLineModel={(idx) => {
                setState((prev) => ({
                  ...prev,
                  activeProviderLineIndex: idx,
                  activeStep: "provider",
                }));
              }}
              onEditLineDetails={(idx) => {
                const target = state.lines[idx];
                setState((prev) => ({
                  ...prev,
                  expandedIds: target
                    ? Array.from(new Set([...prev.expandedIds, target.id]))
                    : prev.expandedIds,
                  activeStep: "details",
                }));
              }}
            />

            <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={() => goToStep("details")}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>
              <Button
                type="button"
                variant="accent"
                disabled={!allLinesValid || !state.confirmedReview}
                onClick={handleStep4Continue}
              >
                Continue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}

        {state.activeStep === "calculate" ? (
          <SpotlightSurface className="space-y-6 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-7">
            <div className="space-y-1">
              <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                Calculate optimization report
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Your confirmed workloads will evaluate across verified vendor
                pricing, caching thresholds, batching rules, and multi-criteria
                model rankings.
              </p>
            </div>

            <div className="grid grid-cols-2 divide-x divide-[var(--border-default)] rounded-sm border border-[var(--border-default)] bg-[var(--bg-canvas)]">
              <div className="p-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                  Confirmed Endpoints
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[var(--text-primary)]">
                  {state.lines.length}
                </p>
              </div>
              <div className="p-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                  Current Baseline ({state.currency})
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[var(--accent-text)]">
                  <AnimatedNumber
                    value={telemetry.baselineUsd}
                    format={(n) => `${formatCurrencyAmount(n, state.currency, 2)}/mo`}
                  />
                </p>
              </div>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] text-xs">
              {state.lines.map((line, i) => (
                <div
                  key={line.id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <span className="font-medium text-[var(--text-primary)]">
                    {i + 1}. {line.label}{" "}
                    <span className="font-mono font-normal text-[var(--text-muted)]">
                      ({PROVIDER_LABELS[line.provider]} · {line.modelSlug})
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                    {line.monthlyRequests?.toLocaleString("en-US") ?? "?"} req/mo
                  </span>
                </div>
              ))}
            </div>

            {calcStage !== "idle" ? (
              <div
                role="status"
                aria-live="polite"
                className="space-y-1.5 rounded-sm border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2.5 font-mono text-xs text-[var(--text-secondary)]"
              >
                <p>
                  {calcStage === "validating"
                    ? "1/3 · Validating workload schema..."
                    : calcStage === "computing"
                      ? "2/3 · Computing sequential cost optimization on server..."
                      : "3/3 · Opening generated optimization report..."}
                </p>
              </div>
            ) : null}

            {submitError ? (
              <Alert variant="error" title="Calculation failed">
                {submitError}
              </Alert>
            ) : null}

            <div className="flex flex-col gap-3 border-t border-[var(--border-default)] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => goToStep("review")}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>
              <Button
                type="button"
                variant="accent"
                size="lg"
                disabled={isSubmitting || !allLinesValid || !state.confirmedReview}
                onClick={handleCalculateReport}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Calculating Report...
                  </>
                ) : (
                  <>
                    <Calculator className="h-4 w-4" aria-hidden="true" />
                    Calculate Optimization Report
                  </>
                )}
              </Button>
            </div>
          </SpotlightSurface>
        ) : null}
      </div>
    </div>
  );
}
