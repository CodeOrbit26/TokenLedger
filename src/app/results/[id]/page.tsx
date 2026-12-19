import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResultsDashboard } from "@/components/results/results-dashboard";
import { fetchResultsReport } from "@/server/report-service";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Optimization Results (${id})`,
    description:
      "Line-by-line deterministic LLM optimization report with model alternatives, caching, batching, and routing math.",
  };
}

export default async function ResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let report;
  try {
    report = await fetchResultsReport(id);
  } catch {
    notFound();
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-14">
      <ResultsDashboard report={report} mode="private" />
    </div>
  );
}
