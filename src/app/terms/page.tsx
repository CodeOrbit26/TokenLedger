import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { PRICING_SNAPSHOT_DATE } from "@/lib/catalog/pricing";
import { Button } from "@/components/ui/button";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/motion";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: `Terms governing the use of ${brandConfig.appName} cost diagnostics and estimates.`,
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="border-b border-[var(--border-default)] pb-6">
        <h1 className="font-sans text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[1.75rem]">
          Terms of service
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-muted)]">
          Estimation scope and operational terms governing {brandConfig.fullTitle}.
        </p>
      </div>

      <RevealGroup className="mt-8 divide-y divide-[var(--border-default)] rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)]">
        <section className="p-5 sm:p-6">
          <RevealItem index={0} staggerMs={60} offsetY={20}>
            <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              1. Modeled cost estimates
            </h2>
            <p className="mt-2 text-sm text-[var(--text-muted)] leading-relaxed">
              All cost figures use published provider rates verified on{" "}
              {PRICING_SNAPSHOT_DATE} alongside documented assumptions (such as a
              90% prefix cache hit ratio and explicit routing shares). Real
              production bills depend on live token distributions, cache TTL hit
              rates, and vendor pricing revisions.
            </p>
          </RevealItem>
        </section>

        <section className="p-5 sm:p-6">
          <RevealItem index={1} staggerMs={60} offsetY={20}>
            <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              2. Quality evaluation responsibility
            </h2>
            <p className="mt-2 text-sm text-[var(--text-muted)] leading-relaxed">
              Model capability placements rely on published evaluations and vendor
              documentation. Engineering teams should benchmark candidate models
              against their internal evaluation suite before shifting production
              traffic.
            </p>
          </RevealItem>
        </section>

        <section className="p-5 sm:p-6">
          <RevealItem index={2} staggerMs={60} offsetY={20}>
            <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              3. Fair usage &amp; rate controls
            </h2>
            <p className="mt-2 text-sm text-[var(--text-muted)] leading-relaxed">
              Automated scraping or bypassing IP rate limits on the intake parser or
              report endpoints is prohibited. The AI extraction parser is governed
              by a hard UTC daily spend ceiling.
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
