"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ExternalLink } from "lucide-react";
import type { ProviderMatrixRow } from "@/lib/reports/summary-helpers";
import { cn, formatCompactNumber } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/motion";

const METHODOLOGY_STEPS = [
  {
    index: "01",
    title: "Baseline spend",
    rule: "(requests × in_tokens / 1M × r_in) + (requests × out_tokens / 1M × r_out)",
    barShare: 100,
    description:
      "Multiplies monthly requests by input and output tokens against published USD per-1M rates, including regional and long-context tiers.",
  },
  {
    index: "02",
    title: "Model sizing",
    rule: "eligible(task, quality_bar, ctx, tools) → min verified cost",
    barShare: 72,
    description:
      "Filters candidates against task quality requirements, context window, and tool support. Unverified models are blocked from automatic recommendations.",
  },
  {
    index: "03",
    title: "Prefix prompt caching",
    rule: "cache_delta applied only when prefix ≥ provider token floor",
    barShare: 56,
    description:
      "Applies cache read/write pricing on the selected target model only when repeated prefixes clear each provider's minimum token floor.",
  },
  {
    index: "04",
    title: "Batch & off-peak windows",
    rule: "remaining × eligible_async_share × verified_discount",
    barShare: 40,
    description:
      "Applies verified 24-hour Batch API or scheduled off-peak discounts exclusively to the remaining eligible traffic share.",
  },
  {
    index: "05",
    title: "Complexity routing",
    rule: "remaining × (1 − compact_share) + compact_share × small_tier",
    barShare: 30,
    description:
      "Optionally models routing a conservative share of simple requests to a smaller verified tier without double-counting prior stages.",
  },
] as const;

const FAQ_ITEMS = [
  {
    question: "How is this different from typical LLM cost calculators?",
    answer:
      "Most calculators sum overlapping discount percentages against baseline spend. TokenLedger runs each stage sequentially against remaining spend so every dollar reduction is counted once.",
  },
  {
    question: "Do I need an API key or account to use TokenLedger?",
    answer:
      "No. Comparing published rates, running the multi-workload analyzer, importing CSV/JSON exports, and generating shareable reports require no sign-in or provider keys.",
  },
  {
    question: "Where do the pricing numbers come from?",
    answer:
      "Every rate comes from official provider pricing pages tracked in immutable snapshots. Models lacking cross-task benchmark evidence are marked unverified and never auto-recommended.",
  },
  {
    question: "Where is AI used inside the application?",
    answer:
      "Only in the optional plain-English description parser when GEMINI_API_KEY is configured server-side. The cost calculation engine is 100% deterministic TypeScript with no LLM calls.",
  },
  {
    question: "What is visible on shared report links?",
    answer:
      "Public /report/[id] links expose only model selections, volumes, and modeled costs. Email addresses, company names, roles, and raw intake notes are stripped server-side.",
  },
] as const;

const MARQUEE_PROVIDERS = [
  "OpenAI",
  "Anthropic",
  "Google Gemini",
  "AWS Bedrock",
  "Mistral AI",
  "DeepSeek",
  "Groq",
  "Together AI",
  "Fireworks AI",
] as const;

export function HeroSection({
  providerCount,
  modelCount,
  snapshotDate,
}: {
  providerCount: number;
  modelCount: number;
  snapshotDate: string;
}) {
  return (
    <section className="relative overflow-hidden pt-16 pb-12 sm:pt-24 sm:pb-16">
      <div
        aria-hidden="true"
        className="dot-grid-bg pointer-events-none absolute inset-0"
      />

      <div className="relative mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="max-w-2xl">
          <h1 className="hero-stagger-1 text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[var(--text-primary)] sm:text-[3.1rem]">
            Know what your LLMs actually cost.
          </h1>
          <p className="hero-stagger-2 mt-4 max-w-xl text-[15.5px] leading-relaxed text-[var(--text-muted)]">
            Compare published token rates across {providerCount} providers and
            calculate sequential savings with no double-counting or inflated
            estimates.
          </p>

          <div className="hero-stagger-3 mt-7 flex flex-wrap items-center gap-4">
            <Button
              asChild
              variant="accent"
              size="lg"
              className="group h-10 px-5 text-[14px]"
            >
              <Link href="/analyze">
                Analyze workload
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>
            <Link
              href="/catalog"
              className="group inline-flex items-center gap-1 text-[14px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              Browse {modelCount} models
              <span
                aria-hidden="true"
                className="transition-transform duration-150 group-hover:translate-x-0.5"
              >
                →
              </span>
            </Link>
          </div>

          <div className="hero-stagger-4 mt-8 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11.5px] text-[var(--text-subtle)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="animate-pulse-dot h-1.5 w-1.5 rounded-full bg-[var(--positive)]"
              />
              Verified {snapshotDate}
            </span>
            <span aria-hidden="true">·</span>
            <span>{providerCount} providers</span>
            <span aria-hidden="true">·</span>
            <span>{modelCount} models</span>
            <span aria-hidden="true">·</span>
            <span>No account required</span>
          </div>
        </div>

        {/* Seamless infinite monochrome provider strip — pauses on hover */}
        <div className="hero-stagger-4 mt-14 border-t border-[var(--border-subtle)] pt-6">
          <div className="marquee-viewport">
            <div className="marquee-track">
              {[0, 1].map((dup) => (
                <div
                  key={dup}
                  aria-hidden={dup === 1 ? "true" : undefined}
                  className="flex shrink-0 items-center gap-10 pr-10"
                >
                  {MARQUEE_PROVIDERS.map((name) => (
                    <Link
                      key={`${dup}-${name}`}
                      href="#providers"
                      tabIndex={dup === 1 ? -1 : undefined}
                      className="whitespace-nowrap text-[13px] font-medium tracking-[-0.01em] text-[var(--text-subtle)] transition-colors hover:text-[var(--text-primary)]"
                    >
                      {name}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

type ProviderFilter = "all" | "proprietary" | "open_weight" | "batch";
type ProviderSort = "default" | "lowest_rate" | "largest_context";

const FILTER_TABS: ReadonlyArray<{ id: ProviderFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "proprietary", label: "Proprietary" },
  { id: "open_weight", label: "Open-weight" },
  { id: "batch", label: "Batch 50%" },
];

export function SupportedProvidersSection({
  providerMatrix,
}: {
  providerMatrix: readonly ProviderMatrixRow[];
}) {
  const [filter, setFilter] = React.useState<ProviderFilter>("all");
  const [sortBy, setSortBy] = React.useState<ProviderSort>("default");
  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = React.useState<{ left: number; width: number }>({
    left: 2,
    width: 0,
  });

  React.useEffect(() => {
    const btn = tabRefs.current[filter];
    if (btn) {
      setPillStyle({ left: btn.offsetLeft, width: btn.offsetWidth });
    }
  }, [filter]);

  const rows = React.useMemo(() => {
    const filtered = providerMatrix.filter((row) => {
      if (filter === "proprietary") return !row.isOpenWeight;
      if (filter === "open_weight") return row.isOpenWeight;
      if (filter === "batch") return row.supportsBatch;
      return true;
    });
    if (sortBy === "lowest_rate") {
      return [...filtered].sort((a, b) => a.minInputUsd - b.minInputUsd);
    }
    if (sortBy === "largest_context") {
      return [...filtered].sort((a, b) => b.maxContextTokens - a.maxContextTokens);
    }
    return filtered;
  }, [providerMatrix, filter, sortBy]);

  return (
    <section
      id="providers"
      className="border-t border-[var(--border-default)] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <Reveal>
          <div className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Providers indexed
              </h2>
              <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">
                Published list rates, context limits, caching floors, and async batch availability.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
              {/* Sliding pill tab bar */}
              <div className="relative flex flex-wrap items-center rounded-md border border-[var(--border-default)] p-0.5">
                {pillStyle.width > 0 && (
                  <span
                    aria-hidden="true"
                    style={{
                      width: pillStyle.width,
                      transform: `translate3d(${pillStyle.left - 2}px, 0, 0)`,
                    }}
                    className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 rounded bg-[var(--bg-surface-muted)] transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  />
                )}
                {FILTER_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    type="button"
                    aria-pressed={filter === tab.id}
                    onClick={() => setFilter(tab.id)}
                    className={cn(
                      "relative z-10 cursor-pointer rounded px-2.5 py-1 transition-colors duration-150",
                      filter === tab.id
                        ? "font-medium text-[var(--text-primary)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Sort providers"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ProviderSort)}
                className="h-8 cursor-pointer rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2 text-[12.5px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)]/20"
              >
                <option value="default">Default order</option>
                <option value="lowest_rate">Lowest $/1M</option>
                <option value="largest_context">Max context</option>
              </select>
            </div>
          </div>
        </Reveal>

        <Reveal delayMs={80}>
          <div className="overflow-x-auto border-t border-[var(--border-default)]">
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[var(--border-default)] text-[11.5px] font-medium text-[var(--text-muted)]">
                  <th className="py-3 pr-3 font-medium">Provider</th>
                  <th className="hidden py-3 pr-4 font-medium md:table-cell">Models</th>
                  <th className="py-3 pr-3 text-right font-medium whitespace-nowrap">Min / 1M</th>
                  <th className="py-3 pr-3 text-right font-medium whitespace-nowrap">Context</th>
                  <th className="hidden py-3 pr-4 text-right font-medium sm:table-cell whitespace-nowrap">Cache floor</th>
                  <th className="hidden py-3 pr-4 font-medium sm:table-cell">Batch</th>
                  <th className="py-3 text-right font-medium">Source</th>
                </tr>
              </thead>
              <tbody
                key={`${filter}-${sortBy}`}
                className="animate-step-in divide-y divide-[var(--border-subtle)]"
              >
                {rows.map((row) => (
                  <tr
                    key={row.provider}
                    className="group transition-colors duration-150 hover:bg-[var(--bg-surface-subtle)]"
                  >
                    <td className="py-3 pr-3 font-medium text-[var(--text-primary)]">
                      {row.providerName}
                    </td>
                    <td className="hidden py-3 pr-4 text-[13px] text-[var(--text-muted)] md:table-cell">
                      {row.flagshipName}, {row.midTierName}, {row.smallestName}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono text-[12.5px] tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                      ${row.minInputUsd.toFixed(row.minInputUsd < 0.1 ? 3 : 2)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono text-[12.5px] tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {formatCompactNumber(row.maxContextTokens)}
                    </td>
                    <td className="hidden py-3 pr-4 text-right font-mono text-[12.5px] tabular-nums text-[var(--text-secondary)] sm:table-cell whitespace-nowrap">
                      {row.cacheFloorTokens
                        ? formatCompactNumber(row.cacheFloorTokens)
                        : "—"}
                    </td>
                    <td className="hidden py-3 pr-4 text-[12.5px] text-[var(--text-muted)] sm:table-cell whitespace-nowrap">
                      {row.supportsBatch ? (
                        <span className="text-[var(--positive)]">50% off</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <a
                        href={row.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[12px] text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                      >
                        Docs
                        <ExternalLink
                          className="h-3 w-3 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          aria-hidden="true"
                        />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function MethodologySection() {
  const [activeIdx, setActiveIdx] = React.useState(0);

  return (
    <section
      id="methodology"
      className="border-t border-[var(--border-default)] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <Reveal className="lg:col-span-4">
            <div>
              <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Order of operations
              </h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--text-muted)]">
                Each stage acts strictly on remaining spend from the previous
                step—never summing overlapping percentages against baseline.
              </p>

              {/* Conceptual animated remaining-spend bar */}
              <div className="mt-6 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-4">
                <div className="flex items-baseline justify-between font-mono text-[11px] text-[var(--text-muted)]">
                  <span>Stage {METHODOLOGY_STEPS[activeIdx]?.index}</span>
                  <span>Conceptual remaining scope</span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                  <div
                    style={{ width: `${METHODOLOGY_STEPS[activeIdx]?.barShare ?? 100}%` }}
                    className={cn(
                      "h-full rounded-full transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      activeIdx === 0 ? "bg-[var(--text-primary)]" : "bg-[var(--positive)]",
                    )}
                  />
                </div>
                <p className="mt-3 break-words font-mono text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {METHODOLOGY_STEPS[activeIdx]?.rule}
                </p>
              </div>
            </div>
          </Reveal>

          <RevealGroup className="lg:col-span-8">
            <ol className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-default)]">
              {METHODOLOGY_STEPS.map((step, idx) => {
                const selected = activeIdx === idx;
                return (
                  <li key={step.index}>
                    <RevealItem index={idx} staggerMs={65} offsetY={20}>
                      <button
                        type="button"
                        onClick={() => setActiveIdx(idx)}
                        onMouseEnter={() => setActiveIdx(idx)}
                        className={cn(
                          "grid w-full cursor-pointer gap-1.5 px-3 py-4 text-left transition-colors duration-150 sm:grid-cols-12 sm:gap-4",
                          selected
                            ? "bg-[var(--bg-surface-subtle)]"
                            : "hover:bg-[var(--bg-surface-subtle)]/60",
                        )}
                      >
                        <span
                          className={cn(
                            "font-mono text-[12px] transition-colors sm:col-span-1",
                            selected
                              ? "font-medium text-[var(--text-primary)]"
                              : "text-[var(--text-subtle)]",
                          )}
                        >
                          {step.index}
                        </span>
                        <h3 className="text-[14px] font-medium text-[var(--text-primary)] sm:col-span-4">
                          {step.title}
                        </h3>
                        <p className="text-[13.5px] leading-relaxed text-[var(--text-muted)] sm:col-span-7">
                          {step.description}
                        </p>
                      </button>
                    </RevealItem>
                  </li>
                );
              })}
            </ol>
          </RevealGroup>
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  const [openIndex, setOpenIndex] = React.useState<number | null>(null);

  return (
    <section
      id="faq"
      className="border-t border-[var(--border-default)] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <Reveal className="lg:col-span-4">
            <div>
              <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Questions
              </h2>
              <p className="mt-2 text-[13.5px] text-[var(--text-muted)]">
                Methodology, pricing sources, and data privacy.
              </p>
            </div>
          </Reveal>

          <RevealGroup className="lg:col-span-8">
            <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-default)]">
              {FAQ_ITEMS.map((item, idx) => {
                const expanded = openIndex === idx;
                return (
                  <div key={item.question}>
                    <RevealItem index={idx} staggerMs={55} offsetY={20}>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setOpenIndex(expanded ? null : idx)}
                        className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-[14px] font-medium text-[var(--text-primary)] transition-colors hover:opacity-75"
                      >
                        <span>{item.question}</span>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 shrink-0 text-[var(--text-subtle)] transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]",
                            expanded && "rotate-180 text-[var(--text-primary)]",
                          )}
                          aria-hidden="true"
                        />
                      </button>
                      <div className="accordion-panel" data-open={expanded}>
                        <div className="accordion-inner">
                          <p className="pb-4 pr-6 text-[13.5px] leading-relaxed text-[var(--text-muted)]">
                            {item.answer}
                          </p>
                        </div>
                      </div>
                    </RevealItem>
                  </div>
                );
              })}
            </div>
          </RevealGroup>
        </div>
      </div>
    </section>
  );
}
