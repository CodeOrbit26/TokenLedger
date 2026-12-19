"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type WizardStepId =
  | "describe"
  | "provider"
  | "details"
  | "review"
  | "calculate";

export interface WizardStep {
  readonly id: WizardStepId;
  readonly number: number;
  readonly title: string;
}

export const WIZARD_STEPS: readonly WizardStep[] = [
  { id: "describe", number: 1, title: "Describe your workload" },
  { id: "provider", number: 2, title: "Select providers & models" },
  { id: "details", number: 3, title: "Configure workloads" },
  { id: "review", number: 4, title: "Review assumptions" },
  { id: "calculate", number: 5, title: "Calculate costs" },
];

export function AnalysisStepper({
  activeStep,
  maxReachableIndex,
  onSelectStep,
  rightSlot,
}: {
  activeStep: WizardStepId;
  maxReachableIndex: number;
  onSelectStep: (step: WizardStepId) => void;
  rightSlot?: React.ReactNode;
}) {
  const activeIndex = WIZARD_STEPS.findIndex((s) => s.id === activeStep);
  const current = WIZARD_STEPS[activeIndex] ?? WIZARD_STEPS[0]!;

  return (
    <nav aria-label="Workload analysis progress" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <span
            data-testid="step-counter"
            className="font-mono text-xs font-medium text-[var(--accent-text)]"
          >
            {current.number} of {WIZARD_STEPS.length}
          </span>
          <span className="text-sm font-medium text-[var(--text-primary)]">
            {current.title}
          </span>
        </div>
        {rightSlot ? <div>{rightSlot}</div> : null}
      </div>

      {/* Subtle 5-segment progress track — only completed prior steps are clickable */}
      <ol className="grid grid-cols-5 gap-1.5" aria-label="Steps">
        {WIZARD_STEPS.map((step, idx) => {
          const isCurrent = step.id === activeStep;
          const isCompleted = idx < activeIndex;
          const isReachable = idx <= maxReachableIndex;

          return (
            <li key={step.id}>
              <button
                type="button"
                disabled={!isReachable}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={`Step ${step.number}: ${step.title}`}
                onClick={() => isReachable && onSelectStep(step.id)}
                className={cn(
                  "block h-1 w-full rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)]/40",
                  isCurrent
                    ? "scale-y-125 bg-[var(--text-primary)]"
                    : isCompleted
                      ? "cursor-pointer bg-[var(--text-primary)]/70 hover:bg-[var(--text-primary)]"
                      : isReachable
                        ? "cursor-pointer bg-[var(--border-strong)] hover:bg-[var(--text-secondary)]"
                        : "cursor-not-allowed bg-[var(--border-subtle)]",
                )}
              />
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
