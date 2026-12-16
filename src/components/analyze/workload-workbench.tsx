"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
} from "lucide-react";
import { getModelWithPricing } from "@/lib/catalog";
import { calculateBaselineMonthlyCostUsd } from "@/lib/engine/cost-engine";
import { EXAMPLE_WORKLOAD_PRESETS } from "@/lib/reports/sample-workloads";
import {
  createDefaultFieldProvenance,
  deriveInferredFields,
  PROVIDER_LABELS,
  WorkloadSubmissionSchema,
  type ExtractedWorkloadLine,
  type ProviderId,
  type WorkloadSubmissionInput,
} from "@/lib/schemas/workload";
import { formatUsd } from "@/lib/utils";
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
import {
  validateDraftLine,
  WorkloadLineCard,
  type DraftWorkloadLine,
} from "@/components/analyze/workload-line-card";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";

const DRAFT_STORAGE_KEY = "tokenledger_analyze_draft_v2";

function nextLineId(): string {
  return `line_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function createBlankLine(index: number): DraftWorkloadLine {
  return {
    id: nextLineId(),
    label: index === 0 ? "Primary AI Workload" : `Workload Line #${index + 1}`,
    provider: "openai",
    modelSlug: "gpt-4o",
    monthlyRequests: null,
    avgInputTokens: null,
    avgOutputTokens: null,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.25,
    batchEligibleShare: 0,
    fieldProvenance: createDefaultFieldProvenance("explicit"),
  };
}

function fromSubmissionToDraftLines(
  submission: WorkloadSubmissionInput,
): DraftWorkloadLine[] {
  return submission.lines.map((line, index) => ({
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
    repeatedPrefixShare: line.repeatedPrefixShare ?? 0.25,
    batchEligibleShare: line.batchEligibleShare ?? 0,
    fieldProvenance: line.fieldProvenance,
  }));
}

interface PersistedDraftState {
  activeStep: WizardStepId;
  intakeMode: "manual" | "plain_english";
  plainDescription: string;
  lines: DraftWorkloadLine[];
  activeProviderLineIndex: number;
  expandedIds: string[];
  confirmedReview: boolean;
}

function getInitialDraftState(): PersistedDraftState {
  const firstLine = createBlankLine(0);
  const fallback: PersistedDraftState = {
    activeStep: "describe",
    intakeMode: "manual",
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
    const safeLines = parsed.lines.map((item, idx) => ({
      ...createBlankLine(idx),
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
      intakeMode:
        parsed.intakeMode === "plain_english" ? "plain_english" : "manual",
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

export function WorkloadWorkbench() {
  const isClient = useIsClient();

  if (!isClient) {
    return (
      <div className="space-y-5" aria-busy="true">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {WIZARD_STEPS.map((step) => (
            <Skeleton key={step.id} className="h-12 w-full rounded-xl" />
          ))}
        </div>
        <Card>
          <CardContent className="pt-6">
            <Skeleton className="h-56 w-full rounded-xl" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return <WorkloadWorkbenchInner />;
}

function WorkloadWorkbenchInner() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [state, setState] = React.useState<PersistedDraftState>(
    getInitialDraftState,
  );
  const [isParsingAi, setIsParsingAi] = React.useState(false);
  const [extractionResult, setExtractionResult] =
    React.useState<ExtractionSummary | null>(null);
  const [fallbackAlert, setFallbackAlert] = React.useState<{
    variant: "info" | "success" | "warning" | "error";
    title: string;
    message: string;
  } | null>(null);
  const [showLineErrors, setShowLineErrors] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Persist non-sensitive workload state continuously across reloads & failures.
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

  const estimatedBaselineMonthlyUsd = React.useMemo(() => {
    return state.lines.reduce((acc, line, index) => {
      if (!lineValidations[index]?.valid) return acc;
      const model = getModelWithPricing(line.modelSlug);
      if (
        !model ||
        line.monthlyRequests === null ||
        line.avgInputTokens === null ||
        line.avgOutputTokens === null
      ) {
        return acc;
      }
      return (
        acc +
        calculateBaselineMonthlyCostUsd(
          {
            monthlyRequests: line.monthlyRequests,
            avgInputTokens: line.avgInputTokens,
            avgOutputTokens: line.avgOutputTokens,
          },
          model,
        )
      );
    }, 0);
  }, [state.lines, lineValidations]);

  const completedSteps = React.useMemo(() => {
    const done = new Set<WizardStepId>();
    if (state.plainDescription.trim().length > 0 || state.lines.length > 0) {
      done.add("describe");
    }
    if (state.lines.every((l) => Boolean(l.provider && l.modelSlug))) {
      done.add("provider");
    }
    if (allLinesValid) {
      done.add("details");
    }
    if (allLinesValid && state.confirmedReview) {
      done.add("review");
    }
    return done;
  }, [state.plainDescription, state.lines, allLinesValid, state.confirmedReview]);

  function setActiveStep(step: WizardStepId) {
    if (step === "review" || step === "calculate") {
      setShowLineErrors(true);
    }
    setState((prev) => ({ ...prev, activeStep: step }));
  }

  async function handleExtractAi() {
    if (state.plainDescription.trim().length < 12) return;
    setIsParsingAi(true);
    setFallbackAlert(null);
    setExtractionResult(null);

    try {
      const response = await fetch("/api/intake/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: state.plainDescription }),
      });

      const payload = (await response.json()) as {
        fallback?: boolean;
        message?: string;
        lines?: ExtractedWorkloadLine[];
        notes?: string;
        error?: { message?: string };
      };

      if (!response.ok || payload.fallback || !payload.lines?.length) {
        setFallbackAlert({
          variant: "warning",
          title: "Manual workload entry ready",
          message:
            payload.message ??
            payload.error?.message ??
            "AI intake fell back safely. Continue configuring your workload manually.",
        });
        return;
      }

      const mapped = fromExtractedToDraftLines(payload.lines);
      setExtractionResult({
        lines: payload.lines,
        notes: payload.notes ?? "",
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
    } catch {
      setFallbackAlert({
        variant: "warning",
        title: "Temporary network error — manual mode intact",
        message:
          "Your text is preserved. You can retry AI extraction or proceed directly to manual configuration.",
      });
    } finally {
      setIsParsingAi(false);
    }
  }

  function applyExamplePreset(
    submission: WorkloadSubmissionInput,
    title: string,
  ) {
    const nextLines = fromSubmissionToDraftLines(submission);
    setFallbackAlert({
      variant: "info",
      title: `Loaded example template: ${title}`,
      message:
        "Review and adjust these sample numbers to match your real traffic before confirming.",
    });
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
  }

  function resetDraft() {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    const blank = createBlankLine(0);
    setExtractionResult(null);
    setFallbackAlert(null);
    setShowLineErrors(false);
    setSubmitError(null);
    setState({
      activeStep: "describe",
      intakeMode: "manual",
      plainDescription: "",
      lines: [blank],
      activeProviderLineIndex: 0,
      expandedIds: [blank.id],
      confirmedReview: false,
    });
    pushToast({ title: "Analysis draft cleared", variant: "info" });
  }

  function addWorkloadLine() {
    const fresh = createBlankLine(state.lines.length);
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
      label: `${source.label} (Copy)`,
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
      setSubmitError(
        "Complete all missing or invalid workload fields before calculating.",
      );
      setActiveStep("details");
      return;
    }

    if (!state.confirmedReview) {
      setSubmitError(
        "Please confirm your reviewed workload assumptions in Step 4 before calculating.",
      );
      setActiveStep("review");
      return;
    }

    const submissionPayload: WorkloadSubmissionInput = {
      intakeMode: state.intakeMode,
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
        repeatedPrefixShare: line.repeatedPrefixShare,
        batchEligibleShare: line.batchEligibleShare,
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
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json()) as {
        report?: { publicId: string };
        error?: { message?: string };
      };

      if (!response.ok || !payload.report?.publicId) {
        setSubmitError(
          payload.error?.message ??
            "Could not calculate optimization report. Your inputs are saved.",
        );
        return;
      }

      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      router.push(`/results/${payload.report.publicId}`);
    } catch {
      setSubmitError(
        "Temporary network failure while saving your report. Your entered data is safely preserved—click Calculate again to retry.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const activeProviderLine =
    state.lines[state.activeProviderLineIndex] ?? state.lines[0]!;

  return (
    <div className="space-y-6">
      <AnalysisStepper
        activeStep={state.activeStep}
        completedSteps={completedSteps}
        onSelectStep={setActiveStep}
      />

      {/* Example Templates & Reset Bar */}
      <Card className="bg-slate-50/70">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Optional sample templates (only loaded on click)
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXAMPLE_WORKLOAD_PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    applyExamplePreset(preset.submission, preset.title)
                  }
                >
                  {preset.title}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <div className="text-right">
              <p className="text-[11px] text-slate-500">
                Active workloads: {state.lines.length}
              </p>
              <p className="font-mono text-xs font-semibold tabular-nums text-[#0b1526]">
                {formatUsd(estimatedBaselineMonthlyUsd, 2)}/mo est.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetDraft}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Step 1: Describe Usage */}
      {state.activeStep === "describe" ? (
        <PlainEnglishIntakePanel
          description={state.plainDescription}
          onDescriptionChange={(text) =>
            setState((prev) => ({ ...prev, plainDescription: text }))
          }
          isParsing={isParsingAi}
          extractionResult={extractionResult}
          fallbackAlert={fallbackAlert}
          onExtract={handleExtractAi}
          onClear={() => {
            setExtractionResult(null);
            setFallbackAlert(null);
            setState((prev) => ({ ...prev, plainDescription: "" }));
          }}
          onSkipToManual={() => setActiveStep("provider")}
          onProceedToReview={() => setActiveStep("details")}
        />
      ) : null}

      {/* Step 2: Select Provider & Model */}
      {state.activeStep === "provider" ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="accent">Step 2 · Provider &amp; Model Selection</Badge>
              {state.lines.length > 1 ? (
                <div className="flex flex-wrap gap-1.5">
                  {state.lines.map((line, idx) => (
                    <Button
                      key={line.id}
                      type="button"
                      size="sm"
                      variant={
                        idx === state.activeProviderLineIndex
                          ? "primary"
                          : "outline"
                      }
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          activeProviderLineIndex: idx,
                        }))
                      }
                    >
                      Line #{idx + 1}: {line.label || "Untitled"}
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>
            <CardTitle className="mt-1">
              Select current provider and model for{" "}
              <span className="text-[#0f766e]">
                {activeProviderLine.label || "this workload"}
              </span>
            </CardTitle>
            <CardDescription>
              Verified model catalog across 6 providers (flagship, mid-tier, and
              smallest tiers). You can also customize models per line in Step 3.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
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

            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveStep("describe")}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>
              <Button
                type="button"
                variant="accent"
                onClick={() => setActiveStep("details")}
              >
                Continue to workload details
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Step 3: Configure Workload Details */}
      {state.activeStep === "details" ? (
        <div className="space-y-4">
          {fallbackAlert ? (
            <Alert variant={fallbackAlert.variant} title={fallbackAlert.title}>
              {fallbackAlert.message}
            </Alert>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Badge variant="accent">Step 3 · Workload Details</Badge>
              <h2 className="mt-1.5 text-lg font-semibold text-[#0b1526]">
                Configure volumes, tokens, task types &amp; optimization hints
              </h2>
            </div>
            <Button type="button" variant="outline" onClick={addWorkloadLine}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add workload line
            </Button>
          </div>

          <div className="space-y-4">
            {state.lines.map((line, index) => (
              <WorkloadLineCard
                key={line.id}
                index={index}
                line={line}
                expanded={state.expandedIds.includes(line.id)}
                canRemove={state.lines.length > 1}
                showValidationErrors={showLineErrors}
                onToggleExpand={() => toggleLineExpanded(line.id)}
                onChange={(next) => updateWorkloadLine(index, next)}
                onDuplicate={() => duplicateWorkloadLine(index)}
                onRemove={() => removeWorkloadLine(index)}
              />
            ))}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveStep("provider")}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to provider
            </Button>
            <Button
              type="button"
              variant="accent"
              onClick={() => {
                setShowLineErrors(true);
                setActiveStep("review");
              }}
            >
              Review assumptions
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}

      {/* Step 4: Review Assumptions */}
      {state.activeStep === "review" ? (
        <div className="space-y-4">
          <ReviewAssumptionsPanel
            lines={state.lines}
            confirmed={state.confirmedReview}
            onConfirmedChange={(checked) =>
              setState((prev) => ({ ...prev, confirmedReview: checked }))
            }
            onEditWorkloads={() => setActiveStep("details")}
          />

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveStep("details")}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to workloads
            </Button>
            <Button
              type="button"
              variant="accent"
              disabled={!allLinesValid || !state.confirmedReview}
              onClick={() => setActiveStep("calculate")}
            >
              Proceed to cost calculation
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}

      {/* Step 5: Calculate Costs */}
      {state.activeStep === "calculate" ? (
        <Card>
          <CardHeader>
            <Badge variant="emerald">Step 5 · Deterministic Calculation</Badge>
            <CardTitle className="mt-1">
              Ready to calculate your optimization report
            </CardTitle>
            <CardDescription>
              Your verified workload configuration will run through our
              deterministic pricing, quality-tier, prompt-caching, batching, and
              routing engine.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Workload Lines</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#0b1526]">
                  {state.lines.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">
                  Estimated Current Monthly Spend
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0b1526]">
                  {formatUsd(estimatedBaselineMonthlyUsd, 2)}/mo
                </p>
              </div>
              <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4">
                <p className="text-xs text-teal-800">Assumption Status</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-teal-950">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  {allLinesValid && state.confirmedReview
                    ? "Reviewed & confirmed"
                    : "Confirmation pending"}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 text-xs text-slate-600">
              <p className="font-semibold text-[#0b1526]">
                Included workload lines
              </p>
              <ul className="mt-2 space-y-1.5">
                {state.lines.map((line, i) => (
                  <li
                    key={line.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span>
                      {i + 1}. {line.label} ({PROVIDER_LABELS[line.provider]} ·{" "}
                      {line.modelSlug})
                    </span>
                    <span className="font-mono text-[#0b1526]">
                      {line.monthlyRequests?.toLocaleString("en-US") ?? "?"} req/mo
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {submitError ? (
              <Alert variant="error" title="Calculation blocked">
                {submitError}
              </Alert>
            ) : null}

            <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveStep("review")}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to review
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
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
