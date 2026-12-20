import type { Metadata } from "next";
import { getIntegrationStatus } from "@/config/env";
import { WorkloadWorkbench } from "@/components/analyze/workload-workbench";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Analyze LLM Workload",
  description:
    "Focused step-by-step workload cost audit across 9 verified LLM providers.",
};

export default function AnalyzePage() {
  const { geminiConfigured } = getIntegrationStatus();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6">
        <h1 className="font-sans text-2xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[1.75rem]">
          Analyze workload
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Five focused steps to audit baseline LLM spending and compute non-double-counted savings.
        </p>
      </div>

      <WorkloadWorkbench aiIntakeConfigured={geminiConfigured} />
    </div>
  );
}
