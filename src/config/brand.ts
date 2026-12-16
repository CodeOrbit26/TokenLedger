export interface BrandConfig {
  readonly appName: string;
  readonly productTitle: string;
  readonly ownerName: string;
  readonly fullTitle: string;
  readonly tagline: string;
  readonly appUrl: string;
  readonly supportEmail: string;
  readonly meterlineUrl: string;
  readonly meterlineDiscountRate: number;
  readonly highSavingsThresholdUsd: number;
  readonly lowSavingsThresholdUsd: number;
  readonly primaryCtaLabel: string;
}

export const brandConfig: BrandConfig = {
  appName: process.env.NEXT_PUBLIC_APP_NAME?.trim() || "TokenLedger",
  productTitle:
    process.env.NEXT_PUBLIC_PRODUCT_TITLE?.trim() || "LLM Cost Optimizer",
  ownerName: process.env.NEXT_PUBLIC_BRAND_OWNER?.trim() || "Meterline",
  get fullTitle() {
    return `${this.appName} — ${this.productTitle}`;
  },
  tagline:
    "Deterministic LLM spend diagnostics for production engineering teams.",
  appUrl:
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
  supportEmail: "hello@meterline.example",
  meterlineUrl: "https://meterline.example/committed-capacity",
  meterlineDiscountRate: 0.2,
  highSavingsThresholdUsd: 1000,
  lowSavingsThresholdUsd: 50,
  primaryCtaLabel: "Analyze your LLM costs",
};
