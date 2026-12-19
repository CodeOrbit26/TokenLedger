import * as React from "react";

/**
 * Minimal geometric ledger mark for TokenLedger.
 */
export function TokenLedgerMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="24" height="24" rx="5" fill="currentColor" className="text-[var(--text-primary)]" />
      <rect x="5" y="6" width="14" height="2" fill="currentColor" className="text-[var(--bg-canvas)]" />
      <rect x="11" y="8" width="2" height="10" fill="currentColor" className="text-[var(--bg-canvas)]" />
      <rect x="5" y="12" width="4" height="2" fill="currentColor" className="text-[var(--bg-canvas)] opacity-60" />
      <rect x="15" y="12" width="4" height="2" fill="currentColor" className="text-[var(--bg-canvas)] opacity-60" />
      <rect x="5" y="16" width="4" height="2" fill="#10b981" />
    </svg>
  );
}
