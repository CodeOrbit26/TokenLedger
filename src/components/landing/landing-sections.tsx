import Link from "next/link";
import {
  ArrowRight,
  Check,
  Database,
  FileCheck2,
  GitBranch,
  Layers,
  Lock,
  Repeat,
  ShieldCheck,
  Sparkles,
  Timer,
} from "lucide-react";
import { brandConfig } from "@/config/brand";
import { MODEL_CATALOGUE } from "@/lib/catalog/models";
import { PRICING_SNAPSHOT_DATE } from "@/lib/catalog/pricing";
import { DEMO_REPORT_ID } from "@/lib/reports/sample-workloads";
import { PROVIDER_LABELS, type ProviderId } from "@/lib/schemas/workload-constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const PROVIDER_ORDER: ProviderId[] = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
];

const CAPABILITIES = [
  {
    step: "01",
    title: "Benchmark-Backed Model Downgrades",
    description:
      "Filters candidate models by your task type and quality bar (must stay frontier, good enough, or cheapest that works) using cited Artificial Analysis and provider benchmarks.",
    icon: Layers,
  },
  {
    step: "02",
    title: "Real Prefix Prompt Caching Math",
    description:
      "Calculates exact cache read and write pricing on the target model using your repeated system-prompt or shared-context token percentage—never on a replaced model.",
    icon: Repeat,
  },
  {
    step: "03",
    title: "24-Hour Batch API Discounts",
    description:
      "Applies verified 50% asynchronous batch discounts strictly to the non-urgent traffic share across providers with Batch API support.",
    icon: Timer,
  },
  {
    step: "04",
    title: "Tiered Complexity Routing",
    description:
      "Models a conservative 30% split of simple requests routed to compact models while preserving primary model accuracy on complex turns.",
    icon: GitBranch,
  },
  {
    step: "05",
    title: "Meterline Committed Capacity",
    description:
      "Separately projects an incremental 20% discount layered on top of already-optimized spend—transparently flagged for workloads saving over $1,000/month.",
    icon: ShieldCheck,
  },
];

const FAQS = [
  {
    question: "Is my data stored?",
    answer:
      "Workload configurations and generated optimization reports are stored only so your results and shareable URL continue working. We never ask for your API keys or raw customer prompts, and email/company details are stored strictly separately and stripped from public /report/[id] links.",
  },
  {
    question: "How accurate is this?",
    answer: `All cost math is 100% deterministic TypeScript using published per-1M token rates, cache read/write multipliers, and batch discounts checked on ${PRICING_SNAPSHOT_DATE}. Because real traffic patterns vary, every assumption (like 90% cache hit ratio and 30% simple-turn routing) is stated openly next to the math.`,
  },
  {
    question: "Do I need an account or login to analyze a workload?",
    answer:
      "No. You can describe your workload in plain English or fill out the multi-line estimator and inspect the full optimization report without entering an email or creating an account.",
  },
  {
    question: "How do you prevent double-counting overlapping discounts?",
    answer:
      "Levers execute in a strict pipeline: (1) model downgrade selects the target model first, (2) prompt caching is calculated strictly on that target model's cache pricing, (3) batch discounts apply only to remaining post-cache spend, and (4) routing applies only to remaining primary spend.",
  },
  {
    question: "What if AI workload extraction fails or hits its limit?",
    answer:
      "Only the plain-English intake step uses an LLM—strictly validated against a Zod schema with an 8-second timeout, per-IP rate limiting, and a hard $5/day spend guard. If disabled, rate-limited, or timed out, the app immediately hands over to the manual workload workbench.",
  },
];

export function HeroSection() {
  return (
    <section className="border-b border-slate-200 bg-white py-16 sm:py-24">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
            <span className="h-2 w-2 rounded-full bg-[#0d9488]" />
            <span>
              Zero login · Pricing verified {PRICING_SNAPSHOT_DATE}
            </span>
          </div>

          <h1 className="mt-5 text-4xl font-semibold tracking-[-0.03em] text-[#0b1526] sm:text-5xl leading-[1.08]">
            Stop paying frontier prices for routine LLM traffic.
          </h1>

          <p className="mt-5 max-w-xl text-base text-slate-600 sm:text-lg leading-relaxed">
            Most engineering teams pick one frontier model at launch and never
            revisit it. {brandConfig.appName} audits your workload across 6
            providers to reveal safe model downgrades, prompt caching, batch
            discounts, and routing savings in under two minutes.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild variant="accent" size="lg">
              <Link href="/analyze">
                {brandConfig.primaryCtaLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href={`/results/${DEMO_REPORT_ID}`}>
                Inspect Live Sample Report
              </Link>
            </Button>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#0d9488]" aria-hidden="true" />
              No API keys required
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#0d9488]" aria-hidden="true" />
              Deterministic math (AI kept out of calculations)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#0d9488]" aria-hidden="true" />
              Shareable PII-free report URL
            </span>
          </div>
        </div>

        {/* Product Interface Preview (Section 5) */}
        <div className="lg:col-span-5">
          <Card className="overflow-hidden border-slate-200 shadow-[0_12px_32px_-12px_rgba(11,21,38,0.12)]">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-slate-300" />
                <span className="ml-2 truncate font-mono text-xs text-slate-600">
                  results/demo-support-saas
                </span>
              </div>
              <Badge variant="emerald" className="shrink-0 whitespace-nowrap">
                Live Preview
              </Badge>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <p className="text-xs font-medium text-slate-600">
                    Current Spend
                  </p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0b1526]">
                    $1,150<span className="text-xs font-normal text-slate-500">/mo</span>
                  </p>
                </div>
                <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-3.5">
                  <p className="text-xs font-medium text-teal-800">
                    Optimized Spend
                  </p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-teal-900">
                    $50.23<span className="text-xs font-normal text-teal-800">/mo</span>
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 rounded-lg border border-slate-200 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0b1526]">
                    Customer Support Copilot
                  </span>
                  <span className="font-mono text-emerald-700">
                    GPT-4o → GPT-4.1 mini
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>40k req/mo · 65% repeated prefix</span>
                  <span className="font-mono font-semibold text-[#0b1526]">
                    -91.5%
                  </span>
                </div>
                <div className="h-px bg-slate-100" />
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0b1526]">
                    Nightly Ticket Tagging
                  </span>
                  <span className="font-mono text-emerald-700">
                    GPT-4o → Llama 3.1 8B Instant
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>200k req/mo · 95% batch eligible</span>
                  <span className="font-mono font-semibold text-[#0b1526]">
                    -98.4%
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-[#0b1526] px-4 py-3 text-white">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-300">
                    Verified Annual Savings
                  </p>
                  <p className="font-mono text-lg font-semibold tabular-nums">
                    $13,197 / year
                  </p>
                </div>
                <Link
                  href={`/results/${DEMO_REPORT_ID}`}
                  className="inline-flex items-center gap-1 rounded-md bg-[#0f766e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#115e59]"
                >
                  Inspect
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}

export function ValuePropositionAndHowItWorks() {
  return (
    <section
      id="how-it-works"
      className="border-b border-slate-200 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <Badge variant="neutral">Why Teams Overspend</Badge>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#0b1526] sm:text-3xl">
            From plain-English workload notes to an audit-ready savings plan
          </h2>
          <p className="mt-2.5 text-sm text-slate-600 sm:text-base leading-relaxed">
            Designed for AI startup founders, CTOs, engineering managers, and
            infrastructure leads who need defensible numbers—not vague LLM
            estimates.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0d9488]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <CardTitle as="h3" className="mt-2">
                1. Describe or configure your stack
              </CardTitle>
              <CardDescription>
                Paste plain-English notes (&ldquo;40k support chats on GPT-4o
                plus 200k nightly classifications&rdquo;) or build lines directly.
                Review and edit every inferred token count before math runs.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0d9488]">
                <Database className="h-4 w-4" aria-hidden="true" />
              </div>
              <CardTitle as="h3" className="mt-2">
                2. Deterministic cost &amp; lever engine
              </CardTitle>
              <CardDescription>
                Evaluates verified per-token, cache read/write, and batch pricing
                in strict sequence so savings never double-count or fabricate
                unrealistic discounts.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0d9488]">
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <CardTitle as="h3" className="mt-2">
                3. Share or lock in capacity
              </CardTitle>
              <CardDescription>
                Share a sanitized public link with your engineering team (email
                and company stripped), email yourself a copy, or review
                Meterline committed-capacity savings.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    </section>
  );
}

export function SupportedProvidersSection() {
  return (
    <section
      id="providers"
      className="border-b border-slate-200 bg-slate-50/50 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Badge variant="neutral">6 Supported Providers</Badge>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#0b1526] sm:text-3xl">
              Flagship, mid-tier, and compact models across every major API
            </h2>
          </div>
          <p className="font-mono text-xs text-slate-500">
            Official rate cards verified {PRICING_SNAPSHOT_DATE}
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PROVIDER_ORDER.map((provider) => {
            const models = MODEL_CATALOGUE.filter(
              (m) => m.provider === provider,
            );
            return (
              <Card key={provider} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle as="h3">{PROVIDER_LABELS[provider]}</CardTitle>
                    <Badge variant="neutral">
                      {models.some((m) => m.isOpenWeight)
                        ? "Open-Weight"
                        : "Managed API"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-xs">
                    {models.slice(0, 4).map((model) => (
                      <li
                        key={model.modelSlug}
                        className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50/70 px-2.5 py-1.5"
                      >
                        <span className="font-medium text-[#0b1526]">
                          {model.displayName}
                        </span>
                        <span className="font-mono text-[11px] uppercase text-slate-500">
                          {model.tierClass.replace("_", "-")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function CapabilitiesSection() {
  return (
    <section id="capabilities" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <Badge variant="accent">Optimization Engine</Badge>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#0b1526] sm:text-3xl">
            Five levers applied in strict non-double-counting order
          </h2>
          <p className="mt-2.5 text-sm text-slate-600 sm:text-base leading-relaxed">
            Saving 50% with Batch API after a 90% model downgrade is very
            different from adding 50% + 90%. Every lever operates strictly on
            the remaining unoptimized spend.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <Card key={cap.step}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0f766e]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-600">
                      LEVER {cap.step}
                    </span>
                  </div>
                  <CardTitle as="h3" className="mt-3">{cap.title}</CardTitle>
                  <CardDescription>{cap.description}</CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  return (
    <section
      id="faq"
      className="border-t border-slate-200 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Badge variant="neutral">Methodology &amp; Trust</Badge>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#0b1526] sm:text-3xl">
              Frequently asked questions
            </h2>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
              Transparent math, server-side secret isolation, and strict limits
              on where AI is used.
            </p>
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              <div className="flex items-center gap-2 font-semibold text-[#0b1526]">
                <Lock className="h-3.5 w-3.5 text-[#0f766e]" aria-hidden="true" />
                Zero client-side secrets
              </div>
              <p className="mt-1.5 leading-relaxed">
                AI intake calls execute strictly inside server Route Handlers
                behind IP rate limiting and a hard $5/day spend cap.
              </p>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-8">
            {FAQS.map((item) => (
              <Card key={item.question}>
                <CardHeader className="pb-2">
                  <CardTitle as="h3" className="text-base">{item.question}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {item.answer}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function FinalCtaBand() {
  return (
    <section className="border-t border-slate-200 bg-[#0b1526] py-14 text-white">
      <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
            Ready to audit your real monthly LLM bill?
          </h2>
          <p className="mt-1.5 text-sm text-slate-300">
            No login required. See line-by-line savings in under two minutes.
          </p>
        </div>
        <Button asChild variant="accent" size="lg">
          <Link href="/analyze">
            {brandConfig.primaryCtaLabel}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
