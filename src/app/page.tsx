import { MODEL_CATALOGUE } from "@/lib/catalog/models";
import {
  MODEL_PRICING_REGISTRY,
  PRICING_SNAPSHOT_DATE,
} from "@/lib/catalog/pricing";
import { PRICING_PROVIDERS } from "@/lib/catalog/providers";
import {
  getQualityTierPlacement,
  isModelSupportedForTask,
} from "@/lib/catalog/quality-tiers";
import { buildProviderCoverageMatrix } from "@/lib/reports/summary-helpers";
import { PROVIDER_LABELS } from "@/lib/schemas/workload-constants";
import {
  FaqSection,
  HeroSection,
  MethodologySection,
  SupportedProvidersSection,
} from "@/components/landing/landing-sections";
import {
  QuickRateCalculator,
  type CalculatorModelOption,
} from "@/components/landing/quick-rate-calculator";

export default function HomePage() {
  const providerMatrix = buildProviderCoverageMatrix();

  const calculatorModels: CalculatorModelOption[] = MODEL_CATALOGUE.flatMap(
    (model) => {
      const pricing = MODEL_PRICING_REGISTRY[model.modelSlug];
      if (
        !pricing ||
        pricing.inputPer1mUsd === null ||
        pricing.outputPer1mUsd === null
      ) {
        return [];
      }
      const chatTier = !isModelSupportedForTask(model.modelSlug, "chat")
        ? "restricted"
        : (getQualityTierPlacement(model.modelSlug, "chat")?.qualityTier ??
          "unverified");

      return [
        {
          modelSlug: model.modelSlug,
          displayName: model.displayName,
          providerId: model.providerId,
          providerLabel: PROVIDER_LABELS[model.providerId],
          inputPer1mUsd: pricing.inputPer1mUsd,
          outputPer1mUsd: pricing.outputPer1mUsd,
          cachedInputPer1mUsd: pricing.cachedInputReadPer1mUsd,
          batchInputPer1mUsd: pricing.batchInputPer1mUsd,
          batchOutputPer1mUsd: pricing.batchOutputPer1mUsd,
          contextWindowTokens: model.contextWindowTokens,
          supportsBatchApi: model.supportsBatchApi,
          supportsPromptCaching: model.supportsPromptCaching,
          chatTier,
          sourceUrl: pricing.sourceUrl,
        },
      ];
    },
  );

  return (
    <>
      <HeroSection
        providerCount={PRICING_PROVIDERS.length}
        modelCount={MODEL_CATALOGUE.length}
        snapshotDate={PRICING_SNAPSHOT_DATE}
      />
      <QuickRateCalculator
        models={calculatorModels}
        snapshotDate={PRICING_SNAPSHOT_DATE}
      />
      <SupportedProvidersSection providerMatrix={providerMatrix} />
      <MethodologySection />
      <FaqSection />
    </>
  );
}
