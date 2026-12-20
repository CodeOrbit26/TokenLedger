import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { Button } from "@/components/ui/button";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/motion";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${brandConfig.appName} handles workload descriptions, API credentials, lead emails, and public shareable reports.`,
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="border-b border-[var(--border-default)] pb-6">
        <h1 className="font-sans text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[1.75rem]">
          Privacy &amp; data handling
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-muted)]">
          {brandConfig.fullTitle} ({brandConfig.ownerName}) is built so teams
          can evaluate LLM spending without sharing vendor keys, production
          logs, or private prompts.
        </p>
      </div>

      <RevealGroup className="mt-8 divide-y divide-[var(--border-default)] rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)]">
        <section className="p-5 sm:p-6">
          <RevealItem index={0} staggerMs={60} offsetY={20}>
            <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              1. What we collect
            </h2>
            <p className="mt-2 text-sm text-[var(--text-muted)] leading-relaxed">
              When you calculate an optimization report, we store the structured
              workload parameters (provider, model identifier, monthly calls,
              token averages, task category, and cache/batch percentages) needed to
              render your results URL. Work email addresses, company names, and
              roles are stored only when explicitly submitted after viewing results.
            </p>
          </RevealItem>
        </section>

        <section className="p-5 sm:p-6">
          <RevealItem index={1} staggerMs={60} offsetY={20}>
            <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              2. Public shareable report URLs (/report/[id])
            </h2>
            <p className="mt-2 text-sm text-[var(--text-muted)] leading-relaxed">
              Public report views and Open Graph previews require explicit sharing
              consent and strip email addresses, company names, roles, and raw
              plain-English intake notes at the server projection layer.
            </p>
          </RevealItem>
        </section>

        <section className="p-5 sm:p-6">
          <RevealItem index={2} staggerMs={60} offsetY={20}>
            <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              3. Plain-English AI intake
            </h2>
            <p className="mt-2 text-sm text-[var(--text-muted)] leading-relaxed">
              When configured, natural-language descriptions (max 2,000
              characters) are parsed server-side strictly into editable JSON fields.
              Never paste credentials, secret keys, or customer PII into the intake
              field.
            </p>
          </RevealItem>
        </section>

        <section className="p-5 sm:p-6">
          <RevealItem index={3} staggerMs={60} offsetY={20}>
            <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              4. Security &amp; abuse protection
            </h2>
            <p className="mt-2 text-sm text-[var(--text-muted)] leading-relaxed">
              Client IP addresses are hashed with SHA-256 strictly for
              sliding-window rate limiting and enforcing the daily AI spend cap. No
              raw IPs or API secrets are persisted in client bundles or public
              views.
            </p>
          </RevealItem>
        </section>
      </RevealGroup>

      <Reveal delayMs={60}>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to overview
          </Link>
        </Button>
        <Button asChild variant="accent" size="sm">
          <Link href="/analyze">
            Analyze workload
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Button>
        </div>
      </Reveal>
    </div>
  );
}
