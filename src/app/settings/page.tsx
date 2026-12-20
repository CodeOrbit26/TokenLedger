import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getIntegrationStatus } from "@/config/env";
import { PersonalGeminiKeyPanel } from "@/components/settings/personal-gemini-key-panel";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/motion";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Settings",
  description:
    "Temporary personal Gemini API key fallback and privacy controls. No login required.",
};

export default function SettingsPage() {
  const { geminiConfigured, dailyBudgetUsd } = getIntegrationStatus();

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-5 py-10 sm:px-6 sm:py-14">
      <div className="border-b border-[var(--border-default)] pb-6">
        <h1 className="font-sans text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[1.75rem]">
          Settings
        </h1>
        <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
          No account or login is required to use TokenLedger. Manage temporary
          AI key fallback and review how your data is handled.
        </p>
      </div>

      <Reveal>
        <PersonalGeminiKeyPanel
          sharedAiConfigured={geminiConfigured}
          dailyBudgetUsd={dailyBudgetUsd}
        />
      </Reveal>

      <Reveal delayMs={70}>
        <section className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="p-5 sm:p-6">
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
            Anonymous access by design
          </h2>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--text-muted)]">
            Analyzing workloads, viewing optimization reports, exporting CSV/JSON
            files, and sharing public report URLs require no login. Email is
            only requested optionally after you see your results.
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
            Privacy &amp; public report isolation
          </h2>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--text-muted)]">
            Public <span className="font-mono text-[12px]">/report/[id]</span>{" "}
            links strip emails, company names, roles, and raw intake text
            server-side. Your temporary Gemini key is never stored in any
            database, cookie, or browser storage.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="sm">
              <Link href="/analyze">
                Analyze workload
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/privacy">Privacy policy</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/catalog">Model catalog</Link>
            </Button>
          </div>
        </div>
        </section>
      </Reveal>
    </div>
  );
}
