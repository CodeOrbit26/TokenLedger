"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Resolver,
} from "react-hook-form";
import {
  ArrowRight,
  Calculator,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  getModelsForProvider,
  getModelWithPricing,
} from "@/lib/catalog";
import { calculateBaselineMonthlyCostUsd } from "@/lib/engine/cost-engine";
import {
  DEMO_SUPPORT_SAAS_SUBMISSION,
  EXAMPLE_WORKLOAD_PRESETS,
} from "@/lib/reports/sample-workloads";
import {
  PROVIDER_LABELS,
  PROVIDER_VALUES,
  QUALITY_REQUIREMENT_LABELS,
  QUALITY_REQUIREMENT_VALUES,
  TASK_TYPE_LABELS,
  TASK_TYPE_VALUES,
  WorkloadSubmissionSchema,
  type ProviderId,
  type WorkloadLineInput,
  type WorkloadSubmissionInput,
} from "@/lib/schemas/workload";
import { formatUsd } from "@/lib/utils";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";

const DRAFT_STORAGE_KEY = "tokenledger_analyze_draft_v1";

const DEFAULT_LINE: WorkloadLineInput = {
  label: "Primary AI Assistant",
  provider: "openai",
  modelSlug: "gpt-4o",
  monthlyRequests: 40000,
  avgInputTokens: 1500,
  avgOutputTokens: 350,
  taskType: "chat",
  qualityRequirement: "good_enough",
  repeatedPrefixShare: 0.5,
  batchEligibleShare: 0.0,
  inferredFields: [],
};

const EXAMPLE_PLAIN_ENGLISH =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

export function WorkloadWorkbench() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = React.useState<"plain_english" | "manual">(
    "plain_english",
  );
  const [isParsingAi, setIsParsingAi] = React.useState(false);
  const [aiStatusAlert, setAiStatusAlert] = React.useState<{
    variant: "info" | "success" | "warning" | "error";
    title: string;
    message: string;
  } | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const hydratedRef = React.useRef(false);

  const form = useForm<WorkloadSubmissionInput>({
    resolver: zodResolver(
      WorkloadSubmissionSchema,
    ) as unknown as Resolver<WorkloadSubmissionInput>,
    defaultValues: {
      intakeMode: "manual",
      rawPromptText: EXAMPLE_PLAIN_ENGLISH,
      lines: [DEFAULT_LINE],
    },
    mode: "onSubmit",
  });

  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: "lines",
  });

  // Restore saved form draft across reloads without synchronous setState cascades.
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          formValues?: WorkloadSubmissionInput;
          plainDescription?: string;
        };
        if (parsed.formValues) {
          const check = WorkloadSubmissionSchema.safeParse(parsed.formValues);
          if (check.success) {
            form.reset({
              ...check.data,
              rawPromptText:
                parsed.plainDescription ??
                check.data.rawPromptText ??
                EXAMPLE_PLAIN_ENGLISH,
            });
          }
        }
      }
    } catch {
      // Ignore malformed local draft state.
    } finally {
      hydratedRef.current = true;
    }
  }, [form]);

  const watchedValues = useWatch({ control: form.control });
  const watchedLines = watchedValues.lines;
  const plainDescription = watchedValues.rawPromptText ?? "";

  React.useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      window.localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          formValues: watchedValues,
          plainDescription,
        }),
      );
    } catch {
      // Ignore storage quota issues.
    }
  }, [watchedValues, plainDescription]);

  const estimatedBaselineMonthlyUsd = React.useMemo(() => {
    return (watchedLines ?? []).reduce((acc, line) => {
      if (!line?.modelSlug) return acc;
      const m = getModelWithPricing(line.modelSlug);
      if (!m) return acc;
      return (
        acc +
        calculateBaselineMonthlyCostUsd(
          {
            monthlyRequests: Number(line.monthlyRequests) || 0,
            avgInputTokens: Number(line.avgInputTokens) || 0,
            avgOutputTokens: Number(line.avgOutputTokens) || 0,
          },
          m,
        )
      );
    }, 0);
  }, [watchedLines]);

  async function handleExtractWithAi() {
    if (plainDescription.trim().length < 12) {
      setAiStatusAlert({
        variant: "warning",
        title: "Add a few more details",
        message:
          "Write at least 12 characters describing your model, volume, or task.",
      });
      return;
    }

    setIsParsingAi(true);
    setAiStatusAlert(null);

    try {
      const response = await fetch("/api/intake/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: plainDescription }),
      });

      const payload = (await response.json()) as {
        fallback?: boolean;
        message?: string;
        lines?: WorkloadLineInput[];
        notes?: string;
        error?: { message?: string };
      };

      if (!response.ok) {
        setAiStatusAlert({
          variant: "warning",
          title: "Switched to manual builder",
          message:
            payload.error?.message ??
            "AI intake is unavailable right now. Review or edit your lines manually below.",
        });
        setActiveTab("manual");
        return;
      }

      if (payload.fallback || !payload.lines?.length) {
        setAiStatusAlert({
          variant: "warning",
          title: "Manual fallback active",
          message:
            payload.message ??
            "AI intake fell back to manual mode. Configure your workload lines below.",
        });
        setActiveTab("manual");
        return;
      }

      replace(payload.lines);
      form.setValue("intakeMode", "plain_english");
      form.setValue("rawPromptText", plainDescription);
      setActiveTab("manual");
      setAiStatusAlert({
        variant: "success",
        title: `Extracted ${payload.lines.length} workload ${payload.lines.length === 1 ? "line" : "lines"}`,
        message:
          "Review highlighted AI-inferred assumptions below before calculating your report.",
      });
      pushToast({
        title: "Workload fields extracted",
        description: "Review inferred values and click Calculate Report.",
        variant: "success",
      });
    } catch {
      setAiStatusAlert({
        variant: "warning",
        title: "Network issue — manual form ready",
        message:
          "Could not reach the AI intake endpoint. You can configure and calculate your workload manually below.",
      });
      setActiveTab("manual");
    } finally {
      setIsParsingAi(false);
    }
  }

  function applyPreset(submission: WorkloadSubmissionInput, label: string) {
    form.reset(submission);
    setActiveTab("manual");
    setAiStatusAlert({
      variant: "info",
      title: `Loaded preset: ${label}`,
      message: "Edit any line values or calculate immediately.",
    });
  }

  function resetDraft() {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    setAiStatusAlert(null);
    setSubmitError(null);
    form.reset({
      intakeMode: "manual",
      rawPromptText: EXAMPLE_PLAIN_ENGLISH,
      lines: [DEFAULT_LINE],
    });
    pushToast({ title: "Draft reset to defaults", variant: "info" });
  }

  async function onSubmit(values: WorkloadSubmissionInput) {
    setIsSubmitting(true);
    setSubmitError(null);

    const payloadToSubmit: WorkloadSubmissionInput = {
      ...values,
      rawPromptText:
        values.intakeMode === "plain_english"
          ? values.rawPromptText
          : undefined,
    };

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadToSubmit),
      });

      const payload = (await response.json()) as {
        report?: { publicId: string };
        error?: { message?: string };
      };

      if (!response.ok || !payload.report?.publicId) {
        setSubmitError(
          payload.error?.message ??
            "Could not calculate your optimization report. Check the highlighted fields.",
        );
        return;
      }

      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      router.push(`/results/${payload.report.publicId}`);
    } catch {
      setSubmitError("Network error while generating your report. Please retry.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const lineErrors = form.formState.errors.lines;

  return (
    <div className="space-y-6">
      {/* Quick Presets Bar */}
      <Card className="bg-slate-50/70">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Start with a realistic stack or describe yours
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXAMPLE_WORKLOAD_PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => applyPreset(preset.submission, preset.title)}
                >
                  {preset.title}
                </Button>
              ))}
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetDraft}
            className="self-start sm:self-center"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset draft
          </Button>
        </CardContent>
      </Card>

      {aiStatusAlert ? (
        <Alert variant={aiStatusAlert.variant} title={aiStatusAlert.title}>
          {aiStatusAlert.message}
        </Alert>
      ) : null}

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "plain_english" | "manual")}
      >
        <TabsList aria-label="Workload intake mode">
          <TabsTrigger value="plain_english">
            <Sparkles className="h-3.5 w-3.5 text-[#0d9488]" aria-hidden="true" />
            Plain-English Intake (AI)
          </TabsTrigger>
          <TabsTrigger value="manual">
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            Structured Workload Lines ({fields.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="plain_english">
          <Card>
            <CardHeader>
              <CardTitle>Describe your LLM workload in plain English</CardTitle>
              <CardDescription>
                Mention models, monthly requests, prompt size, repeated system
                prompts, or nightly batch jobs. We extract editable structured
                fields before running any cost math.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label
                  htmlFor="plain-english-input"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Workload description (max 2,000 characters)
                </label>
                <Textarea
                  id="plain-english-input"
                  value={plainDescription}
                  maxLength={2000}
                  onChange={(e) =>
                    form.setValue("rawPromptText", e.target.value, {
                      shouldDirty: true,
                    })
                  }
                  placeholder={EXAMPLE_PLAIN_ENGLISH}
                  rows={4}
                />
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    AI is used strictly for field extraction; all savings math
                    is deterministic.
                  </span>
                  <span className="font-mono tabular-nums">
                    {plainDescription.length}/2000
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  variant="accent"
                  disabled={isParsingAi}
                  onClick={handleExtractWithAi}
                >
                  {isParsingAi ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Extracting fields...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      Extract structured lines
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveTab("manual")}
                >
                  Skip to manual builder
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    applyPreset(
                      DEMO_SUPPORT_SAAS_SUBMISSION,
                      "Support Bot + Nightly Tagging",
                    )
                  }
                >
                  Use example without AI
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="manual">
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            {fields.map((fieldItem, index) => {
              const currentProvider =
                watchedLines?.[index]?.provider ?? "openai";
              const providerModels = getModelsForProvider(currentProvider);
              const inferredList =
                watchedLines?.[index]?.inferredFields ?? [];
              const inferredSet = new Set(inferredList);
              const errorsForLine = Array.isArray(lineErrors)
                ? lineErrors[index]
                : undefined;

              const renderInferredTag = (fieldName: string) =>
                inferredSet.has(fieldName) ? (
                  <Badge variant="accent" className="ml-1.5 px-1.5 py-0 text-[10px]">
                    AI inferred
                  </Badge>
                ) : null;

              return (
                <Card key={fieldItem.id}>
                  <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <CardTitle className="text-base">
                        Workload Line #{index + 1}
                      </CardTitle>
                      <CardDescription>
                        Configure current model, monthly volume, and optimization
                        constraints.
                      </CardDescription>
                    </div>
                    {fields.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove workload line ${index + 1}`}
                        onClick={() => remove(index)}
                        className="text-slate-500 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Remove
                      </Button>
                    ) : null}
                  </CardHeader>

                  <CardContent className="grid gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="sm:col-span-2 lg:col-span-1">
                      <label
                        htmlFor={`line-${index}-label`}
                        className="mb-1.5 block text-xs font-medium text-slate-700"
                      >
                        Workload name
                        {renderInferredTag("label")}
                      </label>
                      <Input
                        id={`line-${index}-label`}
                        hasError={Boolean(errorsForLine?.label)}
                        {...form.register(`lines.${index}.label`)}
                      />
                      {errorsForLine?.label?.message ? (
                        <p className="mt-1 text-xs text-red-600">
                          {errorsForLine.label.message}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700">
                        Provider
                        {renderInferredTag("provider")}
                      </label>
                      <Controller
                        control={form.control}
                        name={`lines.${index}.provider`}
                        render={({ field }) => (
                          <Select
                            value={field.value}
                            onValueChange={(nextProvider: ProviderId) => {
                              field.onChange(nextProvider);
                              const models = getModelsForProvider(nextProvider);
                              if (models[0]) {
                                form.setValue(
                                  `lines.${index}.modelSlug`,
                                  models[0].modelSlug,
                                );
                              }
                            }}
                          >
                            <SelectTrigger aria-label="Provider">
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
                        )}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700">
                        Current model
                        {renderInferredTag("modelSlug")}
                      </label>
                      <Controller
                        control={form.control}
                        name={`lines.${index}.modelSlug`}
                        render={({ field }) => (
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                          >
                            <SelectTrigger aria-label="Current model">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {providerModels.map((model) => {
                                const pricing = getModelWithPricing(
                                  model.modelSlug,
                                )?.pricing;
                                return (
                                  <SelectItem
                                    key={model.modelSlug}
                                    value={model.modelSlug}
                                  >
                                    {model.displayName} (
                                    {pricing
                                      ? `$${pricing.inputPer1mUsd}/$${pricing.outputPer1mUsd}`
                                      : model.tierClass}
                                    )
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`line-${index}-requests`}
                        className="mb-1.5 block text-xs font-medium text-slate-700"
                      >
                        Requests per month
                        {renderInferredTag("monthlyRequests")}
                      </label>
                      <Input
                        id={`line-${index}-requests`}
                        type="number"
                        min={1}
                        hasError={Boolean(errorsForLine?.monthlyRequests)}
                        {...form.register(`lines.${index}.monthlyRequests`, {
                          valueAsNumber: true,
                        })}
                      />
                      {errorsForLine?.monthlyRequests?.message ? (
                        <p className="mt-1 text-xs text-red-600">
                          {errorsForLine.monthlyRequests.message}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label
                        htmlFor={`line-${index}-in-tokens`}
                        className="mb-1.5 block text-xs font-medium text-slate-700"
                      >
                        Avg input tokens / req
                        {renderInferredTag("avgInputTokens")}
                      </label>
                      <Input
                        id={`line-${index}-in-tokens`}
                        type="number"
                        min={1}
                        hasError={Boolean(errorsForLine?.avgInputTokens)}
                        {...form.register(`lines.${index}.avgInputTokens`, {
                          valueAsNumber: true,
                        })}
                      />
                      {errorsForLine?.avgInputTokens?.message ? (
                        <p className="mt-1 text-xs text-red-600">
                          {errorsForLine.avgInputTokens.message}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label
                        htmlFor={`line-${index}-out-tokens`}
                        className="mb-1.5 block text-xs font-medium text-slate-700"
                      >
                        Avg output tokens / req
                        {renderInferredTag("avgOutputTokens")}
                      </label>
                      <Input
                        id={`line-${index}-out-tokens`}
                        type="number"
                        min={0}
                        hasError={Boolean(errorsForLine?.avgOutputTokens)}
                        {...form.register(`lines.${index}.avgOutputTokens`, {
                          valueAsNumber: true,
                        })}
                      />
                      {errorsForLine?.avgOutputTokens?.message ? (
                        <p className="mt-1 text-xs text-red-600">
                          {errorsForLine.avgOutputTokens.message}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700">
                        Task type
                        {renderInferredTag("taskType")}
                      </label>
                      <Controller
                        control={form.control}
                        name={`lines.${index}.taskType`}
                        render={({ field }) => (
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                          >
                            <SelectTrigger aria-label="Task type">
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
                        )}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700">
                        Quality requirement
                        {renderInferredTag("qualityRequirement")}
                      </label>
                      <Controller
                        control={form.control}
                        name={`lines.${index}.qualityRequirement`}
                        render={({ field }) => (
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                          >
                            <SelectTrigger aria-label="Quality requirement">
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
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor={`line-${index}-prefix`}
                          className="mb-1.5 block text-xs font-medium text-slate-700"
                        >
                          Repeated prefix (%)
                          {renderInferredTag("repeatedPrefixShare")}
                        </label>
                        <Controller
                          control={form.control}
                          name={`lines.${index}.repeatedPrefixShare`}
                          render={({ field }) => (
                            <Input
                              id={`line-${index}-prefix`}
                              type="number"
                              min={0}
                              max={100}
                              value={Math.round((Number(field.value) || 0) * 100)}
                              onChange={(e) => {
                                const pct = Math.min(
                                  100,
                                  Math.max(0, Number(e.target.value) || 0),
                                );
                                field.onChange(pct / 100);
                              }}
                            />
                          )}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`line-${index}-batch`}
                          className="mb-1.5 block text-xs font-medium text-slate-700"
                        >
                          24h Batchable (%)
                          {renderInferredTag("batchEligibleShare")}
                        </label>
                        <Controller
                          control={form.control}
                          name={`lines.${index}.batchEligibleShare`}
                          render={({ field }) => (
                            <Input
                              id={`line-${index}-batch`}
                              type="number"
                              min={0}
                              max={100}
                              value={Math.round((Number(field.value) || 0) * 100)}
                              onChange={(e) => {
                                const pct = Math.min(
                                  100,
                                  Math.max(0, Number(e.target.value) || 0),
                                );
                                field.onChange(pct / 100);
                              }}
                            />
                          )}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}

            {submitError ? (
              <Alert variant="error" title="Validation error">
                {submitError}
              </Alert>
            ) : null}

            <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/90 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    append({
                      ...DEFAULT_LINE,
                      label: `Workload Line #${fields.length + 1}`,
                    })
                  }
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add workload line
                </Button>
                <div className="text-sm">
                  <span className="text-slate-600">
                    Estimated current monthly spend:{" "}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-[#0b1526]">
                    {formatUsd(estimatedBaselineMonthlyUsd, 2)}/mo
                  </span>
                </div>
              </div>

              <Button
                type="submit"
                variant="accent"
                size="lg"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Calculating Report...
                  </>
                ) : (
                  <>
                    Calculate Optimization Report
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            </div>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}
