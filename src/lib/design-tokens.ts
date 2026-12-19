/**
 * Centralized Design Tokens — TokenLedger Minimal Neutral System
 * Paper white surfaces, charcoal ink, hairline rules, emerald strictly for positive savings.
 */
export const designTokens = {
  colors: {
    light: {
      canvas: "#ffffff",
      surface: "#ffffff",
      surfaceSubtle: "#f7f7f8",
      surfaceMuted: "#efefef",
      textPrimary: "#111111",
      textSecondary: "#3f3f46",
      textMuted: "#666670",
      borderDefault: "#e6e6e9",
      borderStrong: "#d4d4d8",
      accent: "#111111",
      accentText: "#111111",
      cyan: "#52525b",
      cyanText: "#3f3f46",
      positive: "#047857",
      warning: "#92400e",
      danger: "#b91c1c",
    },
    dark: {
      canvas: "#09090b",
      surface: "#111113",
      surfaceSubtle: "#18181b",
      surfaceMuted: "#222226",
      textPrimary: "#f4f4f5",
      textSecondary: "#d4d4d8",
      textMuted: "#a1a1aa",
      borderDefault: "#26262a",
      borderStrong: "#3a3a40",
      accent: "#f4f4f5",
      accentText: "#f4f4f5",
      cyan: "#a1a1aa",
      cyanText: "#d4d4d8",
      positive: "#34d399",
      warning: "#fbbf24",
      danger: "#f87171",
    },
  },
  typography: {
    fontDisplay: 'var(--font-inter), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontSans: 'var(--font-inter), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontMono: "var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  spacing: {
    containerMaxWidth: "max-w-[1120px]",
    sectionPaddingY: "py-14 sm:py-20",
    pagePaddingX: "px-5 sm:px-6",
  },
} as const;
