/**
 * Centralized design tokens for TokenLedger (LLM Cost Optimizer).
 * Visual direction: crisp enterprise light surface, deep navy typography,
 * restrained emerald/teal accent, neutral structural hairlines.
 */
export const designTokens = {
  colors: {
    canvas: "#ffffff",
    surfaceSubtle: "#f8fafc",
    surfaceElevated: "#ffffff",
    surfaceMuted: "#f1f5f9",
    navyPrimary: "#0b1526",
    navySecondary: "#1e293b",
    slateBody: "#475569",
    slateMuted: "#64748b",
    borderDefault: "#e2e8f0",
    borderStrong: "#cbd5e1",
    accentPrimary: "#0f766e", // Teal 700 — AA-compliant primary interactive accent
    accentPrimaryHover: "#115e59", // Teal 800
    accentPrimarySoft: "#f0fdfa", // Teal 50
    accentEmerald: "#059669", // Emerald 600 — savings positive signal
    accentEmeraldSoft: "#ecfdf5",
    statusWarning: "#b45309",
    statusWarningSoft: "#fffbeb",
    statusDanger: "#dc2626",
    statusDangerSoft: "#fef2f2",
    statusInfo: "#0369a1",
    statusInfoSoft: "#f0f9ff",
  },
  typography: {
    fontSans: "var(--font-geist-sans), -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontMono: "var(--font-geist-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
    scale: {
      display: "text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.08]",
      h1: "text-3xl sm:text-4xl font-semibold tracking-[-0.025em] leading-[1.15]",
      h2: "text-2xl sm:text-3xl font-semibold tracking-[-0.02em] leading-[1.2]",
      h3: "text-lg font-semibold tracking-[-0.015em] leading-[1.35]",
      body: "text-[15px] leading-[1.6]",
      supporting: "text-sm leading-[1.5]",
      caption: "text-xs leading-[1.4]",
      numeric: "font-mono tabular-nums tracking-[-0.02em]",
      mono: "font-mono text-[13px]",
    },
  },
  spacing: {
    containerMax: "1200px",
    sectionY: "py-16 sm:py-20",
    cardPad: "p-5 sm:p-6",
    gridGap: "gap-6",
  },
  radii: {
    sm: "6px",
    md: "8px",
    lg: "12px",
    xl: "16px",
    pill: "9999px",
  },
  shadows: {
    subtle: "0 1px 2px 0 rgba(11, 21, 38, 0.04)",
    card: "0 1px 3px 0 rgba(11, 21, 38, 0.05), 0 1px 2px -1px rgba(11, 21, 38, 0.04)",
    popover: "0 10px 28px -6px rgba(11, 21, 38, 0.12), 0 4px 12px -4px rgba(11, 21, 38, 0.06)",
  },
  breakpoints: {
    sm: "640px",
    md: "768px",
    lg: "1024px",
    xl: "1280px",
  },
  componentSizes: {
    buttonSm: "h-8 px-3 text-xs",
    buttonMd: "h-10 px-4 text-sm",
    buttonLg: "h-11 px-5 text-sm",
    inputMd: "h-10 px-3 text-sm",
  },
  states: {
    focusRing:
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white",
    hoverSurface: "transition-colors duration-150 hover:bg-slate-50",
  },
} as const;
