"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, Layers } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { DEMO_REPORT_ID } from "@/lib/reports/sample-workloads";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

const NAV_LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#providers", label: "Providers" },
  { href: "/#capabilities", label: "Capabilities" },
  { href: `/results/${DEMO_REPORT_ID}`, label: "Sample Report" },
  { href: "/#faq", label: "FAQ" },
];

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/40"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0b1526] text-white">
            <Layers className="h-4 w-4 text-[#2dd4bf]" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#0b1526]">
              {brandConfig.appName}
            </span>
            <span className="text-[11px] font-medium text-slate-500">
              {brandConfig.productTitle} · {brandConfig.ownerName}
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/40",
                  active
                    ? "bg-slate-100 text-[#0b1526]"
                    : "text-slate-600 hover:bg-slate-50 hover:text-[#0b1526]",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <Button asChild variant="accent" size="md">
            <Link href="/analyze">
              {brandConfig.primaryCtaLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <Button asChild variant="accent" size="sm">
            <Link href="/analyze">Analyze</Link>
          </Button>
          <Drawer open={open} onOpenChange={setOpen}>
            <DrawerTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </Button>
            </DrawerTrigger>
            <DrawerContent side="right">
              <DrawerTitle className="text-base font-semibold text-[#0b1526]">
                {brandConfig.appName}
              </DrawerTitle>
              <DrawerDescription className="mt-1 text-xs text-slate-500">
                {brandConfig.productTitle} by {brandConfig.ownerName}
              </DrawerDescription>
              <nav
                aria-label="Mobile navigation"
                className="mt-6 flex flex-col gap-1"
              >
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-[#0b1526]"
                  >
                    {item.label}
                  </Link>
                ))}
                <Link
                  href="/privacy"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-[#0b1526]"
                >
                  Privacy
                </Link>
                <Link
                  href="/terms"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-[#0b1526]"
                >
                  Terms
                </Link>
              </nav>
              <div className="mt-auto border-t border-slate-100 pt-4">
                <Button
                  asChild
                  variant="accent"
                  size="lg"
                  className="w-full"
                  onClick={() => setOpen(false)}
                >
                  <Link href="/analyze">
                    {brandConfig.primaryCtaLabel}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </DrawerContent>
          </Drawer>
        </div>
      </div>
    </header>
  );
}
