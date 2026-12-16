"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Edit3 } from "lucide-react";
import { getModelWithPricing } from "@/lib/catalog";
import {
  PROVIDER_LABELS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPE_LABELS,
  WORKLOAD_PROVENANCE_FIELDS,
  type WorkloadProvenanceField,
} from "@/lib/schemas/workload";
import {
  validateDraftLine,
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

const FIELD_HUMAN_LABELS: Record<WorkloadProvenanceField, string> = {
  label: "Workload name",
  provider: "Provider",
  modelSlug: "Model",
  monthlyRequests: "Monthly requests",
  avgInputTokens: "Avg input tokens",
  avgOutputTokens: "Avg output tokens",
  taskType: "Task type",
  qualityRequirement: "Quality bar",
  repeatedPrefixShare: "Repeated prefix %",
  batchEligibleShare: "24h batchable %",
};

export function ReviewAssumptionsPanel({
  lines,
  confirmed,
  onConfirmedChange,
  onEditWorkloads,
}: {
  lines: DraftWorkloadLine[];
  confirmed: boolean;
  onConfirmedChange: (checked: boolean) => void;
  onEditWorkloads: () => void;
}) {
  const validations = lines.map((line) => validateDraftLine(line));
  const invalidCount = validations.filter((v) => !v.valid).length;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="accent">Step 4 · Review &amp; Confirm Assumptions</Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onEditWorkloads}
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit workload lines
          </Button>
        </div>
        <CardTitle className="mt-1">
          Verify provided, inferred, and missing parameters
        </CardTitle>
        <CardDescription>
          Confirm that every inferred model mapping or token baseline matches
          your production profile before running deterministic cost math.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {invalidCount > 0 ? (
          <Alert variant="warning" title="Missing or invalid values remain">
            {invalidCount} workload{" "}
            {invalidCount === 1 ? "line still has" : "lines still have"}{" "}
            missing or invalid fields. Return to Step 3 to fill them or apply
            task baselines before calculating.
          </Alert>
        ) : null}

        <div className="space-y-4">
          {lines.map((line, index) => {
            const validation = validations[index]!;
            const modelDisplay =
              getModelWithPricing(line.modelSlug)?.model.displayName ??
              line.modelSlug;

            const explicitFields = WORKLOAD_PROVENANCE_FIELDS.filter(
              (f) => line.fieldProvenance[f] === "explicit",
            );
            const inferredFields = WORKLOAD_PROVENANCE_FIELDS.filter(
              (f) => line.fieldProvenance[f] === "inferred",
            );
            const missingFields = WORKLOAD_PROVENANCE_FIELDS.filter(
              (f) => line.fieldProvenance[f] === "missing",
            );

            return (
              <div
                key={line.id}
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {validation.valid ? (
                      <CheckCircle2
                        className="h-4 w-4 text-emerald-600"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertCircle
                        className="h-4 w-4 text-amber-600"
                        aria-hidden="true"
                      />
                    )}
                    <span className="text-sm font-semibold text-[#0b1526]">
                      {line.label || `Workload Line #${index + 1}`}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-slate-600">
                    {PROVIDER_LABELS[line.provider]} · {modelDisplay}
                  </span>
                </div>

                <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-3">
                  <div>
                    <span className="text-slate-500">Volume: </span>
                    <span className="font-mono font-medium text-[#0b1526]">
                      {line.monthlyRequests !== null
                        ? `${line.monthlyRequests.toLocaleString("en-US")}/mo`
                        : "Missing"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Avg Tokens: </span>
                    <span className="font-mono font-medium text-[#0b1526]">
                      {line.avgInputTokens ?? "?"} in /{" "}
                      {line.avgOutputTokens ?? "?"} out
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Profile: </span>
                    <span className="font-medium text-[#0b1526]">
                      {TASK_TYPE_LABELS[line.taskType]} ·{" "}
                      {QUALITY_REQUIREMENT_LABELS[line.qualityRequirement]}
                    </span>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 border-t border-slate-200/80 pt-3 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-slate-500">
                      Provided ({explicitFields.length}):
                    </span>
                    {explicitFields.map((f) => (
                      <Badge key={f} variant="emerald" className="text-[11px]">
                        {FIELD_HUMAN_LABELS[f]}
                      </Badge>
                    ))}
                  </div>
                  {inferredFields.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-teal-800">
                        Inferred ({inferredFields.length}):
                      </span>
                      {inferredFields.map((f) => (
                        <Badge key={f} variant="accent" className="text-[11px]">
                          {FIELD_HUMAN_LABELS[f]}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                  {missingFields.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-amber-800">
                        Missing ({missingFields.length}):
                      </span>
                      {missingFields.map((f) => (
                        <Badge key={f} variant="warning" className="text-[11px]">
                          {FIELD_HUMAN_LABELS[f]}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-[#0b1526] cursor-pointer">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={invalidCount > 0}
            onChange={(e) => onConfirmedChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0d9488]"
          />
          <span>
            <strong>I confirm these workload values</strong> accurately reflect
            our estimated monthly traffic, token sizes, and quality tolerances
            for cost calculation.
          </span>
        </label>
      </CardContent>
    </Card>
  );
}
