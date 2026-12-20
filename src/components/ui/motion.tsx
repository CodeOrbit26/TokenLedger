"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const DEFAULT_REVEAL_OFFSET_PX = 24;
const DEFAULT_REVEAL_DURATION_MS = 540;
const DEFAULT_STAGGER_MS = 65;
const DEFAULT_MAX_STAGGER_MS = 360;

interface ScrollRevealOptions {
  /** Fraction of element visible before revealing (0–1). */
  threshold?: number;
  /** Observer rootMargin to trigger gently right as elements clear the fold. */
  rootMargin?: string;
}

/**
 * Reusable one-shot IntersectionObserver hook for subtle scroll-triggered reveals.
 * Stamps `data-reveal-hydrated` on <html> so the layout progressive-enhancement
 * failsafe knows React mounted. Never attaches scroll event listeners.
 */
export function useScrollReveal<T extends HTMLElement = HTMLDivElement>(
  options?: ScrollRevealOptions,
): { ref: React.RefObject<T | null>; isVisible: boolean } {
  const threshold = options?.threshold ?? 0.08;
  const rootMargin = options?.rootMargin ?? "0px 0px -24px 0px";
  const ref = React.useRef<T | null>(null);
  const [isVisible, setIsVisible] = React.useState(false);

  React.useEffect(() => {
    document.documentElement.setAttribute("data-reveal-hydrated", "1");

    const el = ref.current;
    if (!el || isVisible) return;

    const revealNow = () => {
      setIsVisible(true);
    };

    if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      const id = requestAnimationFrame(revealNow);
      return () => cancelAnimationFrame(id);
    }

    // Immediately reveal elements already in or above the viewport on load/navigation.
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      const id = requestAnimationFrame(revealNow);
      return () => cancelAnimationFrame(id);
    }

    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const onMotionChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        revealNow();
      }
    };
    mq?.addEventListener("change", onMotionChange);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            revealNow();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold, rootMargin },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      mq?.removeEventListener("change", onMotionChange);
    };
  }, [isVisible, threshold, rootMargin]);

  return { ref, isVisible };
}

/**
 * Scroll-entrance reveal wrapper using IntersectionObserver.
 * Stays visible if JavaScript fails, in print, and under `prefers-reduced-motion`.
 */
export function Reveal({
  children,
  delayMs = 0,
  offsetY = DEFAULT_REVEAL_OFFSET_PX,
  durationMs = DEFAULT_REVEAL_DURATION_MS,
  className,
}: {
  children: React.ReactNode;
  delayMs?: number;
  offsetY?: number;
  durationMs?: number;
  className?: string;
}) {
  const { ref, isVisible } = useScrollReveal<HTMLDivElement>();

  const style = {
    "--reveal-y": `${offsetY}px`,
    "--reveal-duration": `${durationMs}ms`,
    ...(delayMs > 0 ? { "--reveal-delay": `${delayMs}ms` } : {}),
  } as React.CSSProperties;

  return (
    <div
      ref={ref}
      data-reveal={isVisible ? "visible" : "hidden"}
      style={style}
      className={cn("tl-reveal", className)}
    >
      {children}
    </div>
  );
}

/**
 * Coordinates a staggered scroll-triggered entrance across child `RevealItem`
 * elements using a single IntersectionObserver on the group container.
 */
export function RevealGroup({
  children,
  className,
  threshold,
  rootMargin,
}: {
  children: React.ReactNode;
  className?: string;
  threshold?: number;
  rootMargin?: string;
}) {
  const { ref, isVisible } = useScrollReveal<HTMLDivElement>({
    threshold,
    rootMargin,
  });

  return (
    <div
      ref={ref}
      data-reveal-group={isVisible ? "visible" : "hidden"}
      className={className}
    >
      {children}
    </div>
  );
}

/**
 * Staggered child element coordinated by an ancestor `RevealGroup`.
 */
export function RevealItem({
  children,
  index = 0,
  staggerMs = DEFAULT_STAGGER_MS,
  maxDelayMs = DEFAULT_MAX_STAGGER_MS,
  delayMs,
  offsetY = DEFAULT_REVEAL_OFFSET_PX,
  durationMs = DEFAULT_REVEAL_DURATION_MS,
  className,
}: {
  children: React.ReactNode;
  index?: number;
  staggerMs?: number;
  maxDelayMs?: number;
  delayMs?: number;
  offsetY?: number;
  durationMs?: number;
  className?: string;
}) {
  const computedDelay =
    delayMs !== undefined ? delayMs : Math.min(maxDelayMs, Math.max(0, index * staggerMs));

  const style = {
    "--reveal-y": `${offsetY}px`,
    "--reveal-duration": `${durationMs}ms`,
    "--reveal-delay": `${computedDelay}ms`,
  } as React.CSSProperties;

  return (
    <div style={style} className={cn("tl-reveal-item", className)}>
      {children}
    </div>
  );
}

/**
 * Smooth cubic-out tabular counter that cleanly retargets mid-animation
 * (ideal for live range sliders and interactive model switching).
 */
export function AnimatedNumber({
  value,
  format,
  durationMs = 360,
  className,
}: {
  value: number;
  format: (n: number) => string;
  durationMs?: number;
  className?: string;
}) {
  const [displayValue, setDisplayValue] = React.useState<number>(value);
  const currentRef = React.useRef<number>(value);
  const rafRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    const startVal = currentRef.current;
    if (startVal === value) {
      return;
    }

    if (prefersReducedMotion() || typeof requestAnimationFrame === "undefined") {
      currentRef.current = value;
      const id = requestAnimationFrame(() => setDisplayValue(value));
      return () => cancelAnimationFrame(id);
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    let startTime: number | null = null;
    const delta = value - startVal;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startVal + delta * eased;
      currentRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [value, durationMs]);

  const rendered = prefersReducedMotion() ? value : displayValue;

  return (
    <span className={cn("tabular-nums", className)}>{format(rendered)}</span>
  );
}

/**
 * Interactive cursor-tracking monochrome spotlight surface using CSS custom properties.
 * Triggers zero React re-renders during pointer movement.
 */
export function SpotlightSurface({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement | null>(null);

  const handleMouseMove = React.useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      el.style.setProperty("--my", `${e.clientY - rect.top}px`);
    },
    [],
  );

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      className={cn("surface-spotlight", className)}
    >
      {children}
    </div>
  );
}

/**
 * Razor-thin GPU scroll progress indicator docked along the sticky header.
 */
export function ScrollProgressBar() {
  const barRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const el = barRef.current;
    if (!el || prefersReducedMotion()) return;

    let rafId: number | null = null;
    const update = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
      el.style.transform = `scaleX(${ratio})`;
      rafId = null;
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-[1.5px] overflow-hidden"
    >
      <div
        ref={barRef}
        style={{ transform: "scaleX(0)" }}
        className="h-full w-full origin-left bg-[var(--text-primary)] opacity-75 will-change-transform"
      />
    </div>
  );
}
