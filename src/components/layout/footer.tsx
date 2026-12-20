import Link from "next/link";
import { brandConfig } from "@/config/brand";
import { PRICING_SNAPSHOT_DATE, PRICING_VERSION } from "@/lib/catalog/pricing";

export function Footer() {
  return (
    <footer className="border-t border-[var(--border-default)] bg-[var(--bg-canvas)]">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-4 px-5 py-8 text-[13px] text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-medium text-[var(--text-primary)]">
            {brandConfig.appName}
          </span>
          <span className="text-[var(--border-strong)]" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-[11.5px]">
            {PRICING_VERSION} · verified {PRICING_SNAPSHOT_DATE}
          </span>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-5 gap-y-2"
        >
          <Link href="/catalog" className="transition-colors hover:text-[var(--text-primary)]">
            Catalog
          </Link>
          <Link href="/analyze" className="transition-colors hover:text-[var(--text-primary)]">
            Analyze
          </Link>
          <Link href="/privacy" className="transition-colors hover:text-[var(--text-primary)]">
            Privacy
          </Link>
          <Link href="/terms" className="transition-colors hover:text-[var(--text-primary)]">
            Terms
          </Link>
          <Link href="/settings" className="transition-colors hover:text-[var(--text-primary)]">
            Settings
          </Link>
        </nav>
      </div>
    </footer>
  );
}
