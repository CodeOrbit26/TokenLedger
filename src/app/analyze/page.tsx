import type { Metadata } from "next";
import { WorkloadWorkbench } from "@/components/analyze/workload-workbench";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Analyze LLM Workload",
  description:
    "Describe your LLM traffic in plain English or build multi-line token estimates across 6 providers with zero login.",
};

export default function AnalyzePage() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8 max-w-2xl">
        <Badge variant="accent">No login required</Badge>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[#0b1526] sm:text-4xl">
          Analyze your LLM workload
        </h1>
        <p className="mt-2.5 text-sm text-slate-600 sm:text-base leading-relaxed">
          Start with plain-English notes or configure exact request volumes,
          token ratios, quality bars, and cacheable prefixes. Draft changes
          automatically persist across reloads.
        </p>
      </div>

      <WorkloadWorkbench />
    </div>
  );
}
