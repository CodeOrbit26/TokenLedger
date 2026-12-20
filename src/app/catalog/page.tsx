import type { Metadata } from "next";
import { MODEL_CATALOGUE } from "@/lib/catalog/models";
import {
  INITIAL_PRICING_CHANGE_LOGS,
  MODEL_PRICING_REGISTRY,
  PRICING_SNAPSHOT_DATE,
  PRICING_SNAPSHOT_ID,
  PRICING_VERSION,
} from "@/lib/catalog/pricing";
import { PRICING_PROVIDERS, PRICING_SOURCES } from "@/lib/catalog/providers";
import {
  getQualityTierPlacement,
  isModelSupportedForTask,
} from "@/lib/catalog/quality-tiers";
import {
  TASK_TYPE_VALUES,
  type QualityTier,
  type TaskType,
} from "@/lib/schemas/workload-constants";
import {
  ModelCatalogExplorer,
  type CatalogExplorerRow,
} from "@/components/catalog/model-catalog-explorer";
import { Reveal } from "@/components/ui/motion";

export const metadata: Metadata = {
  title: "Model Catalog & Pricing Intelligence",
  description:
    "Browse 35 models across 9 providers with official USD token rates, prompt cache floors, batch discounts, side-by-side comparison, and snapshot change logs.",
};

export default function CatalogPage() {
  const rows: CatalogExplorerRow[] = MODEL_CATALOGUE.flatMap((model) => {
    const pricing = MODEL_PRICING_REGISTRY[model.modelSlug];
    if (!pricing) return [];

    const qualityByTask = {} as Record<TaskType, QualityTier | "restricted">;
    for (const task of TASK_TYPE_VALUES) {
      if (!isModelSupportedForTask(model.modelSlug, task)) {
        qualityByTask[task] = "restricted";
      } else {
        qualityByTask[task] =
          getQualityTierPlacement(model.modelSlug, task)?.qualityTier ??
          "unverified";
      }
    }

    return [{ model, pricing, qualityByTask }];
  });

  return (
    <div className="mx-auto max-w-[1120px] px-5 py-10 sm:px-6 sm:py-12">
      <div className="mb-8 border-b border-[var(--border-default)] pb-6">
        <h1 className="font-sans text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[1.85rem]">
          Model catalog
        </h1>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[var(--text-muted)]">
          Published per-1M USD token rates, caching floors, batch discounts, and
          quality tiers across {PRICING_PROVIDERS.length} providers (
          <span className="whitespace-nowrap font-mono text-[12px]">
            verified {PRICING_SNAPSHOT_DATE}
          </span>
          ). Unverified models are blocked from automatic recommendations.
        </p>
      </div>

      <Reveal delayMs={40}>
        <ModelCatalogExplorer
          rows={rows}
          providers={PRICING_PROVIDERS}
          sources={PRICING_SOURCES}
          changeLogs={INITIAL_PRICING_CHANGE_LOGS}
          snapshotId={PRICING_SNAPSHOT_ID}
          pricingVersion={PRICING_VERSION}
        />
      </Reveal>
    </div>
  );
}
