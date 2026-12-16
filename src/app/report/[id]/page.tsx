import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { brandConfig } from "@/config/brand";
import { ResultsDashboard } from "@/components/results/results-dashboard";
import { fetchPublicReport } from "@/server/report-service";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;

  try {
    const report = await fetchPublicReport(id);
    const annualSavings = `$${Math.round(report.annualSavingsUsd).toLocaleString("en-US")}/yr`;
    const monthlySavings = `$${Math.round(report.monthlySavingsUsd).toLocaleString("en-US")}/mo`;
    const title = `LLM Cost Audit: Save ${annualSavings} (${monthlySavings})`;
    const description = `Verified optimization breakdown across ${report.lines.length} workload line(s): $${Math.round(report.currentMonthlyUsd).toLocaleString("en-US")}/mo → $${Math.round(report.optimizedMonthlyUsd).toLocaleString("en-US")}/mo.`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "article",
        url: `${brandConfig.appUrl}/report/${id}`,
        images: [
          {
            url: `/api/og/${id}`,
            width: 1200,
            height: 630,
            alt: `${brandConfig.appName} savings report`,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [`/api/og/${id}`],
      },
    };
  } catch {
    return {
      title: `Shareable Report (${id})`,
    };
  }
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let report;
  try {
    report = await fetchPublicReport(id);
  } catch {
    notFound();
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 sm:py-14">
      <ResultsDashboard report={report} mode="public" />
    </div>
  );
}
