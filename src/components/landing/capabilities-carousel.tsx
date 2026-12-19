"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock3,
  DatabaseZap,
  GitBranch,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { DEMO_REPORT_ID } from "@/lib/reports/sample-workloads";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/motion";

const CAPABILITY_SLIDES = [
  {
    id: "sizing",
    eyebrow: "Stage 02",
    title: "Benchmark-gated model sizing",
    description:
      "Filters candidates against task quality bars, context windows, tool calling, and modalities—never recommending unverified tiers.",
    accent: "blue" as const,
    icon: SlidersHorizontal,
    href: "/catalog",
    cta: "Browse model catalog",
  },
  {
    id: "caching",
    eyebrow: "Stage 03",
    title: "Prefix prompt caching",
    description:
      "Applies cache read/write prices only when repeated input prefixes clear each provider's minimum token floor.",
    accent: "cyan" as const,
    icon: DatabaseZap,
    href: "/#providers",
    cta: "Check cache floors",
  },
  {
    id: "batch",
    eyebrow: "Stage 04",
    title: "Async batch & off-peak windows",
    description:
      "Models verified 24-hour 50% Batch API discounts separately from DeepSeek's scheduled Off-Peak UTC windows.",
    accent: "navy" as const,
    icon: Clock3,
    href: "/#methodology",
    cta: "Read stage rules",
  },
  {
    id: "routing",
    eyebrow: "Stage 05",
    title: "Conservative complexity routing",
    description:
      "Simulates routing 30% of simple requests to verified compact models while keeping complex calls on the primary tier.",
    accent: "blue" as const,
    icon: GitBranch,
    href: "/analyze",
    cta: "Configure routing",
  },
  {
    id: "ledger",
    eyebrow: "Accounting",
    title: "Zero double-counting math",
    description:
      "Every optimization stage operates strictly on the post-stage remaining dollar balance alongside isolated single-lever deltas.",
    accent: "cyan" as const,
    icon: Scale,
    href: `/results/${DEMO_REPORT_ID}`,
    cta: "Inspect sample ledger",
  },
  {
    id: "sharing",
    eyebrow: "Governance",
    title: "Privacy-safe shareable reports",
    description:
      "Public links strip emails, company names, and raw prompts server-side, with explicit expiry and instant revocation.",
    accent: "navy" as const,
    icon: ShieldCheck,
    href: `/report/${DEMO_REPORT_ID}`,
    cta: "Preview public report",
  },
];

const ACCENT_STYLES = {
  blue: {
    bar: "bg-[var(--accent-primary)]",
    iconWrap:
      "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]",
  },
  cyan: {
    bar: "bg-[var(--cyan-primary)]",
    iconWrap:
      "border-[var(--cyan-border)] bg-[var(--cyan-soft)] text-[var(--cyan-text)]",
  },
  navy: {
    bar: "bg-[var(--text-primary)]",
    iconWrap:
      "border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]",
  },
};

export function CapabilitiesCarouselSection() {
  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = React.useState(0);

  function scrollByCard(direction: -1 | 1) {
    const track = trackRef.current;
    if (!track) return;
    const cardWidth = track.firstElementChild?.getBoundingClientRect().width ?? 340;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({
      left: direction * (cardWidth + 16),
      behavior: reduced ? "auto" : "smooth",
    });
  }

  function jumpToIndex(index: number) {
    const track = trackRef.current;
    if (!track) return;
    const target = track.children[index] as HTMLElement | undefined;
    if (!target) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({
      left: target.offsetLeft - track.offsetLeft,
      behavior: reduced ? "auto" : "smooth",
    });
    setActiveIndex(index);
  }

  function handleScroll() {
    const track = trackRef.current;
    if (!track) return;
    const cardWidth = track.firstElementChild?.getBoundingClientRect().width ?? 340;
    const nextIdx = Math.round(track.scrollLeft / Math.max(1, cardWidth + 16));
    setActiveIndex(Math.min(CAPABILITY_SLIDES.length - 1, Math.max(0, nextIdx)));
  }

  return (
    <section
      id="capabilities"
      aria-labelledby="capabilities-heading"
      className="scroll-mt-16 border-b border-[var(--border-default)] bg-[var(--bg-canvas)] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <Reveal>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--accent-text)]">
                Optimization Capabilities
              </p>
              <h2
                id="capabilities-heading"
                className="mt-1.5 font-sans text-xl font-semibold tracking-[-0.02em] text-[var(--text-primary)] sm:text-2xl"
              >
                Six levers built for real financial accuracy
              </h2>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-end">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Scroll capabilities left"
                onClick={() => scrollByCard(-1)}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Scroll capabilities right"
                onClick={() => scrollByCard(1)}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </Reveal>

        <div
          ref={trackRef}
          onScroll={handleScroll}
          tabIndex={0}
          aria-label="Optimization capabilities carousel"
          className="no-scrollbar mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/40"
        >
          {CAPABILITY_SLIDES.map((slide) => {
            const Icon = slide.icon;
            const style = ACCENT_STYLES[slide.accent];
            return (
              <article
                key={slide.id}
                className="group relative flex w-[290px] shrink-0 snap-start flex-col overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)] transition-all duration-150 hover:border-[var(--accent-border)] hover:shadow-[var(--shadow-card-hover)] sm:w-[340px]"
              >
                <div className={cn("h-1 w-full", style.bar)} aria-hidden="true" />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex h-9 w-9 items-center justify-center rounded-md border",
                        style.iconWrap,
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                      {slide.eyebrow}
                    </span>
                  </div>
                  <h3 className="mt-4 font-sans text-[15px] font-semibold text-[var(--text-primary)]">
                    {slide.title}
                  </h3>
                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[var(--text-muted)]">
                    {slide.description}
                  </p>
                  <Link
                    href={slide.href}
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-text)] transition-colors hover:underline"
                  >
                    {slide.cta}
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        <div
          className="mt-4 flex items-center justify-center gap-1.5"
          role="tablist"
          aria-label="Capabilities carousel position"
        >
          {CAPABILITY_SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={activeIndex === idx}
              aria-label={`Jump to ${slide.title}`}
              onClick={() => jumpToIndex(idx)}
              className={cn(
                "h-1.5 cursor-pointer rounded-full transition-all duration-150",
                activeIndex === idx
                  ? "w-6 bg-[var(--accent-primary)]"
                  : "w-1.5 bg-[var(--border-strong)] hover:bg-[var(--accent-border)]",
              )}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
