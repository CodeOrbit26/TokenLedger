import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { ForbiddenError, GoneError } from "@/lib/errors";
import { ResultsDashboard } from "@/components/results/results-dashboard";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/state-blocks";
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
  let accessIssue: { title: string; description: string } | null = null;
  try {
    report = await fetchPublicReport(id);
  } catch (error) {
    if (error instanceof GoneError) {
      accessIssue = {
        title: "Shared report link is no longer active",
        description: error.message,
      };
    } else if (error instanceof ForbiddenError) {
      accessIssue = {
        title: "This report is marked private",
        description: error.message,
      };
    } else {
      notFound();
    }
  }

  if (accessIssue || !report) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <EmptyState
          title={accessIssue?.title ?? "Report unavailable"}
          description={
            accessIssue?.description ??
            "This report cannot be accessed publicly."
          }
          action={
            <Button asChild variant="accent">
              <Link href="/analyze">
                Run a new cost audit
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-14">
      <ResultsDashboard report={report} mode="public" />
    </div>
  );
}
