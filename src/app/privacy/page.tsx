import type { Metadata } from "next";
import { brandConfig } from "@/config/brand";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${brandConfig.appName} handles workload descriptions, lead emails, and public shareable reports.`,
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <Badge variant="neutral">Trust &amp; Privacy</Badge>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[#0b1526]">
        Privacy &amp; Data Handling
      </h1>
      <p className="mt-3 text-sm text-slate-600 leading-relaxed">
        {brandConfig.fullTitle} (operated by {brandConfig.ownerName}) is built so
        engineering teams can evaluate LLM token spend without sharing API
        credentials, production logs, or private prompts.
      </p>

      <div className="mt-8 space-y-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>1. What we collect</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 leading-relaxed">
            When you run an optimization report, we store the structured
            workload parameters (model names, monthly call volumes, token
            averages, task types, and cache/batch percentages) required to render
            your results URL. Email addresses, optional company names, and roles
            are stored only if you explicitly submit the Save Report or
            Price-Drop Alert form after seeing your results.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>2. Public shareable report URLs (/report/[id])</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 leading-relaxed">
            Public report pages and Open Graph link previews strip your email
            address, company name, role, and original plain-English intake notes
            at the database projection layer. Only models, volumes, and savings
            math appear on public report links.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>3. Plain-English AI intake</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 leading-relaxed">
            When enabled, plain-English workload descriptions (capped at 2,000
            characters) are processed server-side solely to extract editable
            JSON workload fields. Never paste secrets, API keys, or customer PII
            into the intake box.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>4. Security &amp; abuse protection</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 leading-relaxed">
            We hash client IP addresses with SHA-256 solely for sliding-window
            rate limiting and daily AI spend budget enforcement. No raw IP
            addresses or secret keys are stored in client bundles or public
            tables.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
