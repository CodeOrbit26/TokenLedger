"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface WizardStep {
  readonly number: 1 | 2 | 3 | 4 | 5;
  readonly id: "describe" | "provider" | "details" | "review" | "calculate";
  readonly title: string;
  readonly shortLabel: string;
}

export const WIZARD_STEPS: readonly WizardStep[] = [
  { number: 1, id: "describe", title: "Describe usage", shortLabel: "Describe" },
  {
    number: 2,
    id: "provider",
    title: "Select provider & model",
    shortLabel: "Provider",
  },
  {
    number: 3,
    id: "details",
    title: "Configure workloads",
    shortLabel: "Workloads",
  },
  {
    number: 4,
    id: "review",
    title: "Review assumptions",
    shortLabel: "Review",
  },
  {
    number: 5,
    id: "calculate",
    title: "Calculate costs",
    shortLabel: "Calculate",
  },
] as const;

export type WizardStepId = WizardStep["id"];

export function AnalysisStepper({
  activeStep,
  completedSteps,
  onSelectStep,
}: {
  activeStep: WizardStepId;
  completedSteps: ReadonlySet<WizardStepId>;
  onSelectStep: (step: WizardStepId) => void;
}) {
  return (
    <nav aria-label="Workload analysis progress">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {WIZARD_STEPS.map((step) => {
          const isActive = step.id === activeStep;
          const isCompleted = completedSteps.has(step.id) && !isActive;

          return (
            <li key={step.id}>
              <button
                type="button"
                aria-current={isActive ? "step" : undefined}
                onClick={() => onSelectStep(step.id)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/40",
                  isActive
                    ? "border-[#0d9488] bg-teal-50/50 text-[#0b1526]"
                    : isCompleted
                      ? "border-slate-200 bg-white text-[#0b1526] hover:bg-slate-50"
                      : "border-slate-200 bg-slate-50/60 text-slate-600 hover:bg-slate-100/70",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold",
                    isActive
                      ? "bg-[#0f766e] text-white"
                      : isCompleted
                        ? "bg-emerald-700 text-white"
                        : "bg-slate-200 text-slate-700",
                  )}
                >
                  {isCompleted ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    step.number
                  )}
                </span>
                <span className="min-w-0 text-xs font-semibold leading-tight">
                  {step.title}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
