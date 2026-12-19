import type { SupportedCurrency } from "@/lib/schemas/workload-constants";

export const FX_SNAPSHOT_DATE = "2026-12-17";
export const FX_SOURCE_NOTE =
  "Indicative reference exchange rates vs. USD (ECB/RBI mid-market snapshot 2026-12-17). LLM provider invoices generally settle in USD unless regionally contracted.";

/**
 * Multipliers to convert canonical USD amounts into display currency.
 */
export const INDICATIVE_USD_TO_CURRENCY_RATES: Record<SupportedCurrency, number> = {
  USD: 1.0,
  EUR: 0.95,
  GBP: 0.79,
  INR: 84.9,
};

export const CURRENCY_SYMBOLS: Record<SupportedCurrency, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  INR: "₹",
};

export function getFxRateFromUsd(currency: SupportedCurrency): number {
  return INDICATIVE_USD_TO_CURRENCY_RATES[currency] ?? 1.0;
}

export function convertUsdToCurrency(
  amountUsd: number,
  currency: SupportedCurrency = "USD",
): number {
  if (!Number.isFinite(amountUsd)) return 0;
  const rate = getFxRateFromUsd(currency);
  return Math.round((amountUsd * rate + Number.EPSILON) * 100) / 100;
}

export function formatCurrencyAmount(
  amountUsd: number,
  currency: SupportedCurrency = "USD",
  decimals = 2,
): string {
  const converted = amountUsd * getFxRateFromUsd(currency);
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(converted);
}
