"use client";

import * as React from "react";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  Sparkles,
  Trash2,
} from "lucide-react";
import { getModelsForProvider, getModelWithPricing } from "@/lib/catalog";
import { calculateBaselineMonthlyCostUsd } from "@/lib/engine/cost-engine";
import {
  PROVIDER_LABELS,
  PROVIDER_VALUES,
  QUALITY_REQUIREMENT_DESCRIPTIONS,
  QUALITY_REQUIREMENT_LABELS,
  QUALITY_REQUIREMENT_VALUES,
  TASK_TOKEN_BASELINES,
  TASK_TYPE_LABELS,
  TASK_TYPE_VALUES,
  WorkloadLineSchema,
  type FieldProvenanceStatus,
  type ProviderId,
  type TaskType,
  type WorkloadFieldProvenance,
  type WorkloadProvenanceField,
} from "@/lib/schemas/workload";
import { cn, formatUsd } from "@/lib/utils";
import { ProviderBadgeIcon } from "@/components/analyze/provider-badge-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
  repeatedPrefixShare: number;
  batchEligibleShare: number;
  fieldProvenance: WorkloadFieldProvenance;
}

function ProvenancePill({ status }: { status?: FieldProvenanceStatus }) {
  if (!status || status === "explicit") return null;
  if (status === "missing") {
    return (
      <Badge variant="warning" className="ml-1.5 px-1.5 py-0 text-[10px]">
        Missing
      </Badge>
    );
  }
  return (
    <Badge variant="accent" className="ml-1.5 px-1.5 py-0 text-[10px]">
      Inferred
    </Badge>
  );
}

function InfoTooltip({ text, label }: { text: string; label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className="ml-1 inline-flex items-center text-slate-400 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/40 rounded"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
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
    errors.label = "Give this workload line a descriptive name.";
  }
  if (line.monthlyRequests === null || Number.isNaN(line.monthlyRequests)) {
    errors.monthlyRequests = "Enter monthly request volume.";
    missingCount += 1;
  } else if (line.monthlyRequests < 1) {
    errors.monthlyRequests = "Requests per month must be at least 1.";
  }

  if (line.avgInputTokens === null || Number.isNaN(line.avgInputTokens)) {
    errors.avgInputTokens = "Enter average input tokens (or apply baseline).";
    missingCount += 1;
  } else if (line.avgInputTokens < 1) {
    errors.avgInputTokens = "Input tokens must be at least 1.";
  }

  if (line.avgOutputTokens === null || Number.isNaN(line.avgOutputTokens)) {
    errors.avgOutputTokens = "Enter average output tokens (or apply baseline).";
    missingCount += 1;
  } else if (line.avgOutputTokens < 0) {
    errors.avgOutputTokens = "Output tokens cannot be negative.";
  }

  if (Object.keys(errors).length === 0) {
    const schemaCheck = WorkloadLineSchema.safeParse({
      ...line,
      monthlyRequests: line.monthlyRequests,
      avgInputTokens: line.avgInputTokens,
      avgOutputTokens: line.avgOutputTokens,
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
  expanded: boolean;
  canRemove: boolean;
  showValidationErrors: boolean;
  onToggleExpand: () => void;
  onChange: (next: DraftWorkloadLine) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const providerModels = getModelsForProvider(line.provider);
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

  function updateField<K extends WorkloadProvenanceField>(
    field: K,
    value: DraftWorkloadLine[K],
    status: FieldProvenanceStatus = "explicit",
  ) {
    onChange({
      ...line,
      [field]: value,
      fieldProvenance: {
        ...line.fieldProvenance,
        [field]: status,
      },
    });
  }

  function applyTaskBaseline() {
    const base = TASK_TOKEN_BASELINES[line.taskType];
    const nextProvenance = { ...line.fieldProvenance };
    const nextLine = { ...line };

    if (nextLine.avgInputTokens === null || nextProvenance.avgInputTokens === "missing") {
      nextLine.avgInputTokens = base.avgInputTokens;
      nextProvenance.avgInputTokens = "inferred";
    }
    if (nextLine.avgOutputTokens === null || nextProvenance.avgOutputTokens === "missing") {
      nextLine.avgOutputTokens = base.avgOutputTokens;
      nextProvenance.avgOutputTokens = "inferred";
    }
    if (nextProvenance.repeatedPrefixShare === "missing") {
      nextLine.repeatedPrefixShare = base.repeatedPrefixShare;
      nextProvenance.repeatedPrefixShare = "inferred";
    }
    if (nextProvenance.batchEligibleShare === "missing") {
      nextLine.batchEligibleShare = base.batchEligibleShare;
      nextProvenance.batchEligibleShare = "inferred";
    }

    onChange({
      ...nextLine,
      fieldProvenance: nextProvenance,
    });
  }

  return (
    <Card
      data-testid={`workload-line-${index}`}
      className={cn(
        showValidationErrors && !validation.valid
          ? "border-amber-300"
          : "border-slate-200",
      )}
    >
      <CardHeader className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <ProviderBadgeIcon provider={line.provider} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-semibold text-[#0b1526]">
                {line.label || `Workload Line #${index + 1}`}
              </span>
              {validation.valid ? (
                <Badge variant="emerald">Ready</Badge>
              ) : (
                <Badge variant="warning">
                  {validation.missingCount > 0
                    ? `${validation.missingCount} missing`
                    : "Needs review"}
                </Badge>
              )}
              {baselineUsd !== null ? (
                <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
                  {formatUsd(baselineUsd, 2)}/mo baseline
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {PROVIDER_LABELS[line.provider]} ·{" "}
              {modelInfo?.model.displayName ?? line.modelSlug} ·{" "}
              {TASK_TYPE_LABELS[line.taskType]}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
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
              className="text-slate-500 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Remove
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={expanded}
            aria-label={expanded ? `Collapse workload ${index + 1}` : `Expand workload ${index + 1}`}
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
      </CardHeader>

      {expanded ? (
        <CardContent className="space-y-4 pt-5">
          {hasMissingFields ? (
            <div className="flex flex-col gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between">
              <span>
                Some numeric fields were not stated in your description. Enter
                your real token counts below or apply conservative defaults for{" "}
                <strong>{TASK_TYPE_LABELS[line.taskType]}</strong>.
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={applyTaskBaseline}
                className="shrink-0 bg-white"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#0d9488]" aria-hidden="true" />
                Apply task baseline
              </Button>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor={`line-${index}-label`}
                className="mb-1.5 flex items-center text-xs font-medium text-slate-700"
              >
                Workload name
                <ProvenancePill status={line.fieldProvenance.label} />
              </label>
              <Input
                id={`line-${index}-label`}
                value={line.label}
                hasError={showValidationErrors && Boolean(validation.errors.label)}
                onChange={(e) => updateField("label", e.target.value)}
                placeholder="e.g., Support Chat Copilot"
              />
              {showValidationErrors && validation.errors.label ? (
                <p className="mt-1 text-xs text-red-600">
                  {validation.errors.label}
                </p>
              ) : null}
            </div>

            <div>
              <label className="mb-1.5 flex items-center text-xs font-medium text-slate-700">
                Provider
                <ProvenancePill status={line.fieldProvenance.provider} />
              </label>
              <Select
                value={line.provider}
                onValueChange={(nextProvider: ProviderId) => {
                  const models = getModelsForProvider(nextProvider);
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
              <label className="mb-1.5 flex items-center text-xs font-medium text-slate-700">
                Current model
                <ProvenancePill status={line.fieldProvenance.modelSlug} />
              </label>
              <Select
                value={line.modelSlug}
                onValueChange={(slug) => updateField("modelSlug", slug)}
              >
                <SelectTrigger aria-label={`Model for line ${index + 1}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {providerModels.map((model) => {
                    const p = getModelWithPricing(model.modelSlug)?.pricing;
                    return (
                      <SelectItem key={model.modelSlug} value={model.modelSlug}>
                        {model.displayName} (
                        {p
                          ? `$${p.inputPer1mUsd}/$${p.outputPer1mUsd}`
                          : model.tierClass}
                        )
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label
                htmlFor={`line-${index}-requests`}
                className="mb-1.5 flex items-center text-xs font-medium text-slate-700"
              >
                Monthly requests
                <ProvenancePill status={line.fieldProvenance.monthlyRequests} />
              </label>
              <Input
                id={`line-${index}-requests`}
                type="number"
                min={1}
                placeholder="e.g., 40000"
                value={line.monthlyRequests ?? ""}
                hasError={
                  showValidationErrors &&
                  Boolean(validation.errors.monthlyRequests)
                }
                onChange={(e) => {
                  const val = e.target.value;
                  updateField(
                    "monthlyRequests",
                    val === "" ? null : Math.trunc(Number(val)),
                  );
                }}
              />
              {showValidationErrors && validation.errors.monthlyRequests ? (
                <p className="mt-1 text-xs text-red-600">
                  {validation.errors.monthlyRequests}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor={`line-${index}-in-tokens`}
                className="mb-1.5 flex items-center text-xs font-medium text-slate-700"
              >
                Avg input tokens / req
                <InfoTooltip
                  label="Explain input tokens"
                  text="All system instructions, conversation history, RAG chunks, and user message tokens sent per API call (~750 words ≈ 1,000 tokens)."
                />
                <ProvenancePill status={line.fieldProvenance.avgInputTokens} />
              </label>
              <Input
                id={`line-${index}-in-tokens`}
                type="number"
                min={1}
                placeholder="e.g., 1200"
                value={line.avgInputTokens ?? ""}
                hasError={
                  showValidationErrors &&
                  Boolean(validation.errors.avgInputTokens)
                }
                onChange={(e) => {
                  const val = e.target.value;
                  updateField(
                    "avgInputTokens",
                    val === "" ? null : Math.trunc(Number(val)),
                  );
                }}
              />
              {showValidationErrors && validation.errors.avgInputTokens ? (
                <p className="mt-1 text-xs text-red-600">
                  {validation.errors.avgInputTokens}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor={`line-${index}-out-tokens`}
                className="mb-1.5 flex items-center text-xs font-medium text-slate-700"
              >
                Avg output tokens / req
                <InfoTooltip
                  label="Explain output tokens"
                  text="Tokens generated by the model per reply (typically 3x–5x more expensive per token than input tokens)."
                />
                <ProvenancePill status={line.fieldProvenance.avgOutputTokens} />
              </label>
              <Input
                id={`line-${index}-out-tokens`}
                type="number"
                min={0}
                placeholder="e.g., 350"
                value={line.avgOutputTokens ?? ""}
                hasError={
                  showValidationErrors &&
                  Boolean(validation.errors.avgOutputTokens)
                }
                onChange={(e) => {
                  const val = e.target.value;
                  updateField(
                    "avgOutputTokens",
                    val === "" ? null : Math.trunc(Number(val)),
                  );
                }}
              />
              {showValidationErrors && validation.errors.avgOutputTokens ? (
                <p className="mt-1 text-xs text-red-600">
                  {validation.errors.avgOutputTokens}
                </p>
              ) : null}
            </div>

            <div>
              <label className="mb-1.5 flex items-center text-xs font-medium text-slate-700">
                Task type
                <ProvenancePill status={line.fieldProvenance.taskType} />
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
            </div>

            <div>
              <label className="mb-1.5 flex items-center text-xs font-medium text-slate-700">
                Quality requirement
                <InfoTooltip
                  label="Explain quality requirements"
                  text={QUALITY_REQUIREMENT_DESCRIPTIONS[line.qualityRequirement]}
                />
                <ProvenancePill
                  status={line.fieldProvenance.qualityRequirement}
                />
              </label>
              <Select
                value={line.qualityRequirement}
                onValueChange={(
                  req: (typeof QUALITY_REQUIREMENT_VALUES)[number],
                ) => updateField("qualityRequirement", req)}
              >
                <SelectTrigger
                  aria-label={`Quality requirement for line ${index + 1}`}
                >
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
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor={`line-${index}-prefix`}
                  className="mb-1.5 flex items-center text-xs font-medium text-slate-700"
                >
                  Prefix (%)
                  <InfoTooltip
                    label="Explain repeated prefix caching"
                    text="Share of input tokens that stay identical across calls (system prompt, tool schemas, shared docs) eligible for prompt caching."
                  />
                  <ProvenancePill
                    status={line.fieldProvenance.repeatedPrefixShare}
                  />
                </label>
                <Input
                  id={`line-${index}-prefix`}
                  type="number"
                  min={0}
                  max={100}
                  value={Math.round(line.repeatedPrefixShare * 100)}
                  onChange={(e) => {
                    const pct = Math.min(
                      100,
                      Math.max(0, Number(e.target.value) || 0),
                    );
                    updateField("repeatedPrefixShare", pct / 100);
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor={`line-${index}-batch`}
                  className="mb-1.5 flex items-center text-xs font-medium text-slate-700"
                >
                  Batchable (%)
                  <InfoTooltip
                    label="Explain 24-hour batch eligibility"
                    text="Share of requests that can tolerate asynchronous 24-hour turnaround (e.g. nightly tagging or evaluations) for 50% Batch API pricing."
                  />
                  <ProvenancePill
                    status={line.fieldProvenance.batchEligibleShare}
                  />
                </label>
                <Input
                  id={`line-${index}-batch`}
                  type="number"
                  min={0}
                  max={100}
                  value={Math.round(line.batchEligibleShare * 100)}
                  onChange={(e) => {
                    const pct = Math.min(
                      100,
                      Math.max(0, Number(e.target.value) || 0),
                    );
                    updateField("batchEligibleShare", pct / 100);
                  }}
                />
              </div>
            </div>
          </div>
        </CardContent>
      ) : null}
    </Card>
  );
}
