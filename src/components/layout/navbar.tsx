"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { cn } from "@/lib/utils";
import { TokenLedgerMark } from "@/components/layout/brand-mark";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { ScrollProgressBar } from "@/components/ui/motion";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

const NAV_LINKS = [
  { href: "/catalog", label: "Catalog" },
  { href: "/analyze", label: "Analyze" },
  { href: "/settings", label: "Settings" },
];

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-default)] bg-[var(--bg-canvas)]/92 backdrop-blur-md transition-colors">
      <ScrollProgressBar />
      <div className="mx-auto flex h-14 max-w-[1120px] items-center justify-between gap-6 px-5 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)]/30"
          >
            <TokenLedgerMark className="h-5 w-5 shrink-0" />
            <span className="font-sans text-[14.5px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              {brandConfig.appName}
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden h-14 items-center gap-6 md:flex"
          >
            {NAV_LINKS.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative inline-flex h-full items-center text-[13.5px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--text-primary)]/30",
                    active
                      ? "font-medium text-[var(--text-primary)] after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:bg-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/login"
            className="px-2 py-1 text-[13.5px] text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
          >
            Sign in
          </Link>
          <ThemeToggle />
          <Button asChild variant="accent" size="sm" className="h-8 px-3.5 text-[13px]">
            <Link href="/analyze">Analyze workload</Link>
          </Button>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <Button asChild variant="accent" size="sm" className="h-8 px-3 text-[13px]">
            <Link href="/analyze">Analyze</Link>
          </Button>
          <Drawer open={open} onOpenChange={setOpen}>
            <DrawerTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label="Open navigation menu"
                className="h-8 w-8 border-[var(--border-default)]"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </Button>
            </DrawerTrigger>
            <DrawerContent side="right">
              <DrawerTitle className="font-sans text-sm font-semibold text-[var(--text-primary)]">
                {brandConfig.appName}
              </DrawerTitle>
              <DrawerDescription className="mt-0.5 text-xs text-[var(--text-muted)]">
                {brandConfig.productTitle}
              </DrawerDescription>
              <nav
                aria-label="Mobile navigation"
                className="mt-6 flex flex-col divide-y divide-[var(--border-subtle)] border-y border-[var(--border-default)]"
              >
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="py-3 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {item.label}
                  </Link>
                ))}
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="py-3 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Sign in
                </Link>
                <Link
                  href="/privacy"
                  onClick={() => setOpen(false)}
                  className="py-3 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Privacy
                </Link>
                <Link
                  href="/terms"
                  onClick={() => setOpen(false)}
                  className="py-3 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Terms
                </Link>
              </nav>
            </DrawerContent>
          </Drawer>
        </div>
      </div>
    </header>
  );
}
