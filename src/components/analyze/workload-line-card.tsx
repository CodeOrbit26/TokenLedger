"use client";

import * as React from "react";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { getModelsForProvider, getModelWithPricing } from "@/lib/catalog";
import { calculateBaselineMonthlyCostUsd } from "@/lib/engine/cost-engine";
import { formatCurrencyAmount } from "@/lib/engine/fx";
import {
  PROVIDER_LABELS,
  PROVIDER_VALUES,
  QUALITY_REQUIREMENT_DESCRIPTIONS,
  QUALITY_REQUIREMENT_LABELS,
  QUALITY_REQUIREMENT_VALUES,
  REGION_LABELS,
  REGION_VALUES,
  TASK_TOKEN_BASELINES,
  TASK_TYPE_LABELS,
  TASK_TYPE_VALUES,
  WorkloadLineSchema,
  type FieldProvenanceStatus,
  type InferenceRegion,
  type LineDataSource,
  type ProviderId,
  type SupportedCurrency,
  type TaskType,
  type WorkloadFieldProvenance,
  type WorkloadProvenanceField,
} from "@/lib/schemas/workload";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface DraftWorkloadLine {
  id: string;
  label: string;
  provider: ProviderId;
  modelSlug: string;
  monthlyRequests: number | null;
  avgInputTokens: number | null;
  avgOutputTokens: number | null;
  taskType: TaskType;
  qualityRequirement: (typeof QUALITY_REQUIREMENT_VALUES)[number];
  repeatedPrefixShare: number | null;
  batchEligibleShare: number | null;
  region?: InferenceRegion;
  offPeakShare?: number;
  latencySlaMs?: number | null;
  minContextTokens?: number | null;
  requireToolCalling?: boolean;
  requireStructuredOutput?: boolean;
  tokenReductionShare?: number;
  outputReductionShare?: number;
  dataSource?: LineDataSource;
  fieldProvenance: WorkloadFieldProvenance;
}

const TASK_PLAIN_ENGLISH_HINTS: Record<TaskType, string> = {
  chat: "Interactive support or assistant conversations needing low latency.",
  classification_extraction:
    "Structured tagging, JSON parsing, spam checks, or routing.",
  summarisation:
    "Condensing transcripts, call notes, PDFs, or support threads.",
  code_generation:
    "Writing, explaining, reviewing, or refactoring software code.",
  rag_qa:
    "Answering user questions strictly grounded in retrieved documents.",
  agentic_multi_step:
    "Multi-turn planning workflows calling APIs or verification loops.",
};

function FieldHelpTooltip({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="ml-1 inline-flex cursor-help align-middle text-[var(--text-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-none"
          aria-label={text}
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}

function ProvenanceTag({ status }: { status?: FieldProvenanceStatus }) {
  if (!status || status === "explicit") return null;
  const label =
    status === "missing"
      ? "Missing"
      : status === "verified_provider"
        ? "Synced"
        : status === "imported_billing"
          ? "Billing"
          : status === "estimated"
            ? "Estimated"
            : "Inferred";
  return (
    <span
      className={cn(
        "ml-1.5 font-mono text-[10px]",
        status === "missing"
          ? "text-[var(--warning-text)]"
          : "text-[var(--accent-text)]",
      )}
    >
      · {label}
    </span>
  );
}

export function validateDraftLine(line: DraftWorkloadLine): {
  valid: boolean;
  missingCount: number;
  errors: Partial<Record<WorkloadProvenanceField, string>>;
} {
  const errors: Partial<Record<WorkloadProvenanceField, string>> = {};
  let missingCount = 0;

  if (!line.label.trim()) {
    errors.label = "Give this endpoint or feature a clear name.";
  }
  if (line.monthlyRequests === null || Number.isNaN(line.monthlyRequests)) {
    errors.monthlyRequests = "Required monthly request count.";
    missingCount += 1;
  } else if (!Number.isInteger(line.monthlyRequests) || line.monthlyRequests < 1) {
    errors.monthlyRequests = "Must be a whole number >= 1.";
  }

  if (line.avgInputTokens === null || Number.isNaN(line.avgInputTokens)) {
    errors.avgInputTokens = "Required average prompt/input tokens.";
    missingCount += 1;
  } else if (!Number.isInteger(line.avgInputTokens) || line.avgInputTokens < 1) {
    errors.avgInputTokens = "Must be a whole number >= 1.";
  }

  if (line.avgOutputTokens === null || Number.isNaN(line.avgOutputTokens)) {
    errors.avgOutputTokens = "Required average output/reply tokens.";
    missingCount += 1;
  } else if (!Number.isInteger(line.avgOutputTokens) || line.avgOutputTokens < 0) {
    errors.avgOutputTokens = "Must be a whole number >= 0.";
  }

  if (
    line.repeatedPrefixShare !== null &&
    (Number.isNaN(line.repeatedPrefixShare) ||
      line.repeatedPrefixShare < 0 ||
      line.repeatedPrefixShare > 1)
  ) {
    errors.repeatedPrefixShare = "Must be between 0% and 100%.";
  }

  if (
    line.batchEligibleShare !== null &&
    (Number.isNaN(line.batchEligibleShare) ||
      line.batchEligibleShare < 0 ||
      line.batchEligibleShare > 1)
  ) {
    errors.batchEligibleShare = "Must be between 0% and 100%.";
  }

  if (Object.keys(errors).length === 0) {
    const schemaCheck = WorkloadLineSchema.safeParse({
      id: line.id,
      label: line.label.trim(),
      provider: line.provider,
      modelSlug: line.modelSlug,
      monthlyRequests: line.monthlyRequests,
      avgInputTokens: line.avgInputTokens,
      avgOutputTokens: line.avgOutputTokens,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      repeatedPrefixShare: line.repeatedPrefixShare ?? 0,
      batchEligibleShare: line.batchEligibleShare ?? 0,
      region: line.region,
      offPeakShare: line.offPeakShare,
      latencySlaMs: line.latencySlaMs,
      minContextTokens: line.minContextTokens,
      requireToolCalling: line.requireToolCalling,
      requireStructuredOutput: line.requireStructuredOutput,
      tokenReductionShare: line.tokenReductionShare,
      outputReductionShare: line.outputReductionShare,
      dataSource: line.dataSource,
      inferredFields: [],
      fieldProvenance: line.fieldProvenance,
    });
    if (!schemaCheck.success) {
      for (const issue of schemaCheck.error.issues) {
        const key = issue.path[0] as WorkloadProvenanceField | undefined;
        if (key && !errors[key]) {
          errors[key] = issue.message;
        }
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    missingCount,
    errors,
  };
}

export function WorkloadLineCard({
  index,
  line,
  currency = "USD",
  expanded,
  canRemove,
  showValidationErrors,
  onToggleExpand,
  onChange,
  onDuplicate,
  onRemove,
}: {
  index: number;
  line: DraftWorkloadLine;
  currency?: SupportedCurrency;
  expanded: boolean;
  canRemove: boolean;
  showValidationErrors: boolean;
  onToggleExpand: () => void;
  onChange: (next: DraftWorkloadLine) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const [showAdvanced, setShowAdvanced] = React.useState(false);
  const [touched, setTouched] = React.useState<
    Partial<Record<WorkloadProvenanceField, boolean>>
  >({});

  const providerModels = getModelsForProvider(line.provider).filter(
    (m) => m.availability === "available",
  );
  const modelInfo = getModelWithPricing(line.modelSlug);
  const validation = validateDraftLine(line);

  const baselineUsd =
    validation.valid &&
    modelInfo &&
    line.monthlyRequests !== null &&
    line.avgInputTokens !== null &&
    line.avgOutputTokens !== null
      ? calculateBaselineMonthlyCostUsd(
          {
            monthlyRequests: line.monthlyRequests,
            avgInputTokens: line.avgInputTokens,
            avgOutputTokens: line.avgOutputTokens,
            region: line.region,
          },
          modelInfo,
        )
      : null;

  const hasMissingFields =
    line.fieldProvenance.avgInputTokens === "missing" ||
    line.fieldProvenance.avgOutputTokens === "missing" ||
    line.fieldProvenance.monthlyRequests === "missing" ||
    line.avgInputTokens === null ||
    line.avgOutputTokens === null ||
    line.monthlyRequests === null;

  function markTouched(field: WorkloadProvenanceField) {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  }

  function shouldShowError(field: WorkloadProvenanceField): boolean {
    return Boolean(
      (showValidationErrors || touched[field]) && validation.errors[field],
    );
  }

  function updateField<K extends WorkloadProvenanceField>(
    field: K,
    value: DraftWorkloadLine[K],
    status: FieldProvenanceStatus = "explicit",
  ) {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
    onChange({
      ...line,
      [field]: value,
      fieldProvenance: {
        ...line.fieldProvenance,
        [field]: status,
      },
    });
  }

  function applySampleTaskBaseline() {
    const base = TASK_TOKEN_BASELINES[line.taskType];
    const nextProvenance = { ...line.fieldProvenance };
    const nextLine = { ...line };

    if (!nextLine.label.trim()) {
      nextLine.label = `${TASK_TYPE_LABELS[line.taskType]} Workload`;
      nextProvenance.label = "inferred";
    }
    if (nextLine.monthlyRequests === null) {
      nextLine.monthlyRequests = 25000;
      nextProvenance.monthlyRequests = "inferred";
    }
    if (nextLine.avgInputTokens === null || nextProvenance.avgInputTokens === "missing") {
      nextLine.avgInputTokens = base.avgInputTokens;
      nextProvenance.avgInputTokens = "inferred";
    }
    if (nextLine.avgOutputTokens === null || nextProvenance.avgOutputTokens === "missing") {
      nextLine.avgOutputTokens = base.avgOutputTokens;
      nextProvenance.avgOutputTokens = "inferred";
    }
    if (nextLine.repeatedPrefixShare === null) {
      nextLine.repeatedPrefixShare = base.repeatedPrefixShare;
      nextProvenance.repeatedPrefixShare = "inferred";
    }
    if (nextLine.batchEligibleShare === null) {
      nextLine.batchEligibleShare = base.batchEligibleShare;
      nextProvenance.batchEligibleShare = "inferred";
    }

    onChange({
      ...nextLine,
      fieldProvenance: nextProvenance,
    });
  }

  return (
    <div
      data-testid={`workload-line-${index}`}
      className={cn(
        "rounded-md border bg-[var(--bg-surface)] transition-colors",
        showValidationErrors && !validation.valid
          ? "border-[var(--warning-border)]"
          : "border-[var(--border-default)]",
      )}
    >
      {/* Compact Header Row */}
      <div className="flex flex-col gap-2.5 border-b border-[var(--border-subtle)] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-[var(--text-subtle)]">
              #{index + 1}
            </span>
            <span className="truncate text-sm font-medium text-[var(--text-primary)]">
              {line.label.trim() || `Untitled workload #${index + 1}`}
            </span>
            {baselineUsd !== null ? (
              <span className="font-mono text-xs tabular-nums text-[var(--accent-text)]">
                Est. baseline {formatCurrencyAmount(baselineUsd, currency, 2)}/mo
              </span>
            ) : (
              <span className="font-mono text-[11px] text-[var(--text-subtle)]">
                {validation.missingCount > 0
                  ? `${validation.missingCount} required field${validation.missingCount === 1 ? "" : "s"} empty`
                  : "Complete required fields"}
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
            {PROVIDER_LABELS[line.provider]} ·{" "}
            {modelInfo?.model.displayName ?? line.modelSlug} ·{" "}
            {TASK_TYPE_LABELS[line.taskType]}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDuplicate}
            aria-label={`Duplicate workload ${index + 1}`}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Duplicate
          </Button>
          {canRemove ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRemove}
              aria-label={`Remove workload ${index + 1}`}
              className="text-[var(--text-muted)] hover:text-[var(--danger)]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Remove
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={expanded}
            aria-label={
              expanded ? `Collapse workload ${index + 1}` : `Expand workload ${index + 1}`
            }
            onClick={onToggleExpand}
          >
            {expanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                Collapse
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                Expand
              </>
            )}
          </Button>
        </div>
      </div>

      {expanded ? (
        <div className="space-y-6 p-5">
          {hasMissingFields ? (
            <div className="flex flex-col gap-2.5 rounded-sm border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between">
              <span>
                Enter your actual monthly volume and token sizes below. Need quick sample estimates for{" "}
                <strong className="text-[var(--text-primary)]">
                  {TASK_TYPE_LABELS[line.taskType]}
                </strong>
                ?
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={applySampleTaskBaseline}
                className="shrink-0"
              >
                Fill example defaults
              </Button>
            </div>
          ) : null}

          {/* Group 1: Endpoint & Task */}
          <div className="space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
              1. Endpoint &amp; Quality Tolerance
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`line-${index}-label`}
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Workload name
                  <ProvenanceTag status={line.fieldProvenance.label} />
                </label>
                <Input
                  id={`line-${index}-label`}
                  value={line.label}
                  hasError={shouldShowError("label")}
                  onBlur={() => markTouched("label")}
                  onChange={(e) => updateField("label", e.target.value)}
                  placeholder="e.g., Support Chat Copilot"
                />
                {shouldShowError("label") ? (
                  <p className="mt-1 text-xs text-[var(--danger)]">
                    {validation.errors.label}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[var(--text-subtle)]">
                    Short name for the AI feature or endpoint.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    Provider
                  </label>
                  <Select
                    value={line.provider}
                    onValueChange={(nextProvider: ProviderId) => {
                      const models = getModelsForProvider(nextProvider).filter(
                        (m) => m.availability === "available",
                      );
                      const nextSlug = models[0]?.modelSlug ?? line.modelSlug;
                      onChange({
                        ...line,
                        provider: nextProvider,
                        modelSlug: nextSlug,
                        fieldProvenance: {
                          ...line.fieldProvenance,
                          provider: "explicit",
                          modelSlug: "explicit",
                        },
                      });
                    }}
                  >
                    <SelectTrigger aria-label={`Provider for line ${index + 1}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROVIDER_VALUES.map((provider) => (
                        <SelectItem key={provider} value={provider}>
                          {PROVIDER_LABELS[provider]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    Model
                  </label>
                  <Select
                    value={line.modelSlug}
                    onValueChange={(slug) => updateField("modelSlug", slug)}
                  >
                    <SelectTrigger aria-label={`Model for line ${index + 1}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {providerModels.map((model) => (
                        <SelectItem key={model.modelSlug} value={model.modelSlug}>
                          {model.displayName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Task type
                  <ProvenanceTag status={line.fieldProvenance.taskType} />
                </label>
                <Select
                  value={line.taskType}
                  onValueChange={(nextTask: TaskType) =>
                    updateField("taskType", nextTask)
                  }
                >
                  <SelectTrigger aria-label={`Task type for line ${index + 1}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_TYPE_VALUES.map((task) => (
                      <SelectItem key={task} value={task}>
                        {TASK_TYPE_LABELS[task]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="mt-1 text-[11px] text-[var(--text-subtle)]">
                  {TASK_PLAIN_ENGLISH_HINTS[line.taskType]}
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Quality requirement
                  <ProvenanceTag status={line.fieldProvenance.qualityRequirement} />
                </label>
                <Select
                  value={line.qualityRequirement}
                  onValueChange={(req: (typeof QUALITY_REQUIREMENT_VALUES)[number]) =>
                    updateField("qualityRequirement", req)
                  }
                >
                  <SelectTrigger aria-label={`Quality requirement for line ${index + 1}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {QUALITY_REQUIREMENT_VALUES.map((req) => (
                      <SelectItem key={req} value={req}>
                        {QUALITY_REQUIREMENT_LABELS[req]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="mt-1 text-[11px] text-[var(--text-subtle)]">
                  {QUALITY_REQUIREMENT_DESCRIPTIONS[line.qualityRequirement]}
                </p>
              </div>
            </div>
          </div>

          {/* Group 2: Traffic & Token Volume */}
          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
              2. Monthly Volume &amp; Token Sizes
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor={`line-${index}-requests`}
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Monthly requests
                  <FieldHelpTooltip text="Total API calls made to this model over 30 days." />
                  <ProvenanceTag status={line.fieldProvenance.monthlyRequests} />
                </label>
                <Input
                  id={`line-${index}-requests`}
                  type="number"
                  min={1}
                  placeholder="e.g., 40000"
                  className="font-mono tabular-nums"
                  value={line.monthlyRequests ?? ""}
                  hasError={shouldShowError("monthlyRequests")}
                  onBlur={() => markTouched("monthlyRequests")}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateField(
                      "monthlyRequests",
                      val === "" ? null : Math.trunc(Number(val)),
                    );
                  }}
                />
                {shouldShowError("monthlyRequests") ? (
                  <p className="mt-1 text-xs text-[var(--danger)]">
                    {validation.errors.monthlyRequests}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[var(--text-subtle)]">
                    Total calls per month.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`line-${index}-in-tokens`}
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Avg input tokens / req
                  <FieldHelpTooltip text="Average tokens sent per request (system prompt + context + user text). ~750 English words equals ~1,000 tokens." />
                  <ProvenanceTag status={line.fieldProvenance.avgInputTokens} />
                </label>
                <Input
                  id={`line-${index}-in-tokens`}
                  type="number"
                  min={1}
                  placeholder="e.g., 1200"
                  className="font-mono tabular-nums"
                  value={line.avgInputTokens ?? ""}
                  hasError={shouldShowError("avgInputTokens")}
                  onBlur={() => markTouched("avgInputTokens")}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateField(
                      "avgInputTokens",
                      val === "" ? null : Math.trunc(Number(val)),
                    );
                  }}
                />
                {shouldShowError("avgInputTokens") ? (
                  <p className="mt-1 text-xs text-[var(--danger)]">
                    {validation.errors.avgInputTokens}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[var(--text-subtle)]">
                    ~750 words ≈ 1,000 tokens
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`line-${index}-out-tokens`}
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Avg output tokens / req
                  <FieldHelpTooltip text="Average tokens generated back by the model per request. Set 0 only for pure single-token or no-text endpoints." />
                  <ProvenanceTag status={line.fieldProvenance.avgOutputTokens} />
                </label>
                <Input
                  id={`line-${index}-out-tokens`}
                  type="number"
                  min={0}
                  placeholder="e.g., 350"
                  className="font-mono tabular-nums"
                  value={line.avgOutputTokens ?? ""}
                  hasError={shouldShowError("avgOutputTokens")}
                  onBlur={() => markTouched("avgOutputTokens")}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateField(
                      "avgOutputTokens",
                      val === "" ? null : Math.trunc(Number(val)),
                    );
                  }}
                />
                {shouldShowError("avgOutputTokens") ? (
                  <p className="mt-1 text-xs text-[var(--danger)]">
                    {validation.errors.avgOutputTokens}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[var(--text-subtle)]">
                    Reply length generated per call.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Group 3: Caching & Batch Eligibility */}
          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
              3. Prompt Caching &amp; Async Batching (Optional)
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`line-${index}-prefix`}
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Repeated prefix share (%)
                  <FieldHelpTooltip text="Percentage of input tokens that stay identical across requests (system instructions, few-shot examples). Leave blank if none (0%)." />
                  <ProvenanceTag status={line.fieldProvenance.repeatedPrefixShare} />
                </label>
                <Input
                  id={`line-${index}-prefix`}
                  type="number"
                  min={0}
                  max={100}
                  placeholder="0 (leave empty for none)"
                  className="font-mono tabular-nums"
                  value={
                    line.repeatedPrefixShare === null
                      ? ""
                      : Math.round(line.repeatedPrefixShare * 100)
                  }
                  hasError={shouldShowError("repeatedPrefixShare")}
                  onBlur={() => markTouched("repeatedPrefixShare")}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === "") {
                      updateField("repeatedPrefixShare", null);
                      return;
                    }
                    const pct = Number(raw);
                    updateField("repeatedPrefixShare", pct / 100);
                  }}
                />
                {shouldShowError("repeatedPrefixShare") ? (
                  <p className="mt-1 text-xs text-[var(--danger)]">
                    {validation.errors.repeatedPrefixShare}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[var(--text-subtle)]">
                    Leave empty for 0% (no prefix caching assumed).
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`line-${index}-batch`}
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  24h batch-eligible (%)
                  <FieldHelpTooltip text="Share of traffic that is asynchronous (nightly jobs, backfills) and can wait up to 24 hours for a 50% batch discount where supported." />
                  <ProvenanceTag status={line.fieldProvenance.batchEligibleShare} />
                </label>
                <Input
                  id={`line-${index}-batch`}
                  type="number"
                  min={0}
                  max={100}
                  placeholder="0 (real-time traffic)"
                  className="font-mono tabular-nums"
                  value={
                    line.batchEligibleShare === null
                      ? ""
                      : Math.round(line.batchEligibleShare * 100)
                  }
                  hasError={shouldShowError("batchEligibleShare")}
                  onBlur={() => markTouched("batchEligibleShare")}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === "") {
                      updateField("batchEligibleShare", null);
                      return;
                    }
                    const pct = Number(raw);
                    updateField("batchEligibleShare", pct / 100);
                  }}
                />
                {shouldShowError("batchEligibleShare") ? (
                  <p className="mt-1 text-xs text-[var(--danger)]">
                    {validation.errors.batchEligibleShare}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[var(--text-subtle)]">
                    Leave empty for 0% (strictly real-time calls).
                  </p>
                )}
              </div>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                {showAdvanced
                  ? "Hide region, SLA latency & token trim options"
                  : "Optional: region, latency SLA, capabilities & prompt trim"}
              </button>

              {showAdvanced ? (
                <div className="mt-3 grid gap-4 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Region
                    </label>
                    <Select
                      value={line.region ?? "global"}
                      onValueChange={(reg: InferenceRegion) =>
                        onChange({ ...line, region: reg })
                      }
                    >
                      <SelectTrigger aria-label={`Region for line ${index + 1}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {REGION_VALUES.map((r) => (
                          <SelectItem key={r} value={r}>
                            {REGION_LABELS[r]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Off-peak UTC (%)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      className="font-mono tabular-nums"
                      value={Math.round((line.offPeakShare ?? 0) * 100)}
                      onChange={(e) =>
                        onChange({
                          ...line,
                          offPeakShare:
                            Math.min(100, Math.max(0, Number(e.target.value) || 0)) / 100,
                        })
                      }
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Input trim (%)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={60}
                      className="font-mono tabular-nums"
                      value={Math.round((line.tokenReductionShare ?? 0) * 100)}
                      onChange={(e) =>
                        onChange({
                          ...line,
                          tokenReductionShare:
                            Math.min(60, Math.max(0, Number(e.target.value) || 0)) / 100,
                        })
                      }
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Output trim (%)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={60}
                      className="font-mono tabular-nums"
                      value={Math.round((line.outputReductionShare ?? 0) * 100)}
                      onChange={(e) =>
                        onChange({
                          ...line,
                          outputReductionShare:
                            Math.min(60, Math.max(0, Number(e.target.value) || 0)) / 100,
                        })
                      }
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Max latency SLA (ms)
                    </label>
                    <Input
                      type="number"
                      min={50}
                      max={120000}
                      placeholder="Optional"
                      className="font-mono tabular-nums"
                      value={line.latencySlaMs ?? ""}
                      onChange={(e) =>
                        onChange({
                          ...line,
                          latencySlaMs: e.target.value
                            ? Math.trunc(Number(e.target.value))
                            : null,
                        })
                      }
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 pt-5 text-xs text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={Boolean(line.requireToolCalling)}
                      onChange={(e) =>
                        onChange({ ...line, requireToolCalling: e.target.checked })
                      }
                      className="h-4 w-4 rounded-xs accent-[var(--accent-primary)]"
                    />
                    Require tool calling
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 pt-5 text-xs text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={Boolean(line.requireStructuredOutput)}
                      onChange={(e) =>
                        onChange({
                          ...line,
                          requireStructuredOutput: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded-xs accent-[var(--accent-primary)]"
                    />
                    Require structured JSON
                  </label>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
