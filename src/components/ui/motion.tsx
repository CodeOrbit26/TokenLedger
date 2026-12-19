"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Scroll-entrance reveal wrapper using IntersectionObserver.
 * Keeps content immediately visible in print/reduced-motion and glides in smoothly on scroll.
 */
export function Reveal({
  children,
  delayMs = 0,
  className,
}: {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;

    if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight + 120) {
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.05, rootMargin: "0px 0px 80px 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      style={
        delayMs > 0 && visible ? { transitionDelay: `${delayMs}ms` } : undefined
      }
      className={cn(
        "transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[opacity,transform]",
        visible
          ? "translate-y-0 opacity-100"
          : "translate-y-4 opacity-0 print:translate-y-0 print:opacity-100",
        className,
      )}
    >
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
