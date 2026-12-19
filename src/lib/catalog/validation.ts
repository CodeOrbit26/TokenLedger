import { MODEL_CATALOGUE } from "@/lib/catalog/models";
import { MODEL_PRICING_REGISTRY } from "@/lib/catalog/pricing";
import { PRICING_SOURCES } from "@/lib/catalog/providers";
import {
  PricingModelValidationSchema,
  PricingSnapshotValidationSchema,
  type PricingChangeLog,
  type PricingModel,
  type PricingSnapshot,
} from "@/lib/catalog/types";

export interface CatalogValidationResult {
  readonly ok: boolean;
  readonly validModelCount: number;
  readonly validSnapshotCount: number;
  readonly unavailableCount: number;
  readonly errors: readonly string[];
}

const TRACKED_PRICE_FIELDS: readonly (keyof Pick<
  PricingSnapshot,
  | "inputPer1mUsd"
  | "outputPer1mUsd"
  | "cachedInputReadPer1mUsd"
  | "cachedInputWritePer1mUsd"
  | "batchInputPer1mUsd"
  | "batchOutputPer1mUsd"
  | "batchDiscountRate"
>)[] = [
  "inputPer1mUsd",
  "outputPer1mUsd",
  "cachedInputReadPer1mUsd",
  "cachedInputWritePer1mUsd",
  "batchInputPer1mUsd",
  "batchOutputPer1mUsd",
  "batchDiscountRate",
];

/**
 * Validates every catalog model and pricing snapshot against Zod schemas and financial invariants.
 * Distinguishes explicit unavailable (`null`) pricing from valid $0 or positive rates.
 */
export function validatePricingCatalog(
  models: readonly PricingModel[] = MODEL_CATALOGUE,
  snapshots: Record<string, PricingSnapshot> = MODEL_PRICING_REGISTRY,
): CatalogValidationResult {
  const errors: string[] = [];
  const sourceIds = new Set(PRICING_SOURCES.map((s) => s.sourceId));
  let validModelCount = 0;
  let validSnapshotCount = 0;
  let unavailableCount = 0;

  for (const model of models) {
    const parsedModel = PricingModelValidationSchema.safeParse(model);
    if (!parsedModel.success) {
      errors.push(
        `Model ${model.modelSlug}: ${parsedModel.error.issues[0]?.message ?? "invalid metadata"}`,
      );
      continue;
    }
    validModelCount += 1;

    const snap = snapshots[model.modelSlug];
    if (!snap) {
      errors.push(`Model ${model.modelSlug} has no PricingSnapshot entry.`);
      continue;
    }

    const parsedSnap = PricingSnapshotValidationSchema.safeParse(snap);
    if (!parsedSnap.success) {
      errors.push(
        `Snapshot ${model.modelSlug}: ${parsedSnap.error.issues[0]?.message ?? "invalid snapshot"}`,
      );
      continue;
    }

    if (snap.providerId !== model.providerId) {
      errors.push(
        `Snapshot ${model.modelSlug} providerId (${snap.providerId}) disagrees with model providerId (${model.providerId}).`,
      );
      continue;
    }

    if (!sourceIds.has(snap.sourceId)) {
      errors.push(
        `Snapshot ${model.modelSlug} references unknown sourceId "${snap.sourceId}".`,
      );
      continue;
    }

    if (snap.availability === "available") {
      if (snap.inputPer1mUsd === null || snap.outputPer1mUsd === null) {
        errors.push(
          `Snapshot ${model.modelSlug} is marked available but has null input/output pricing.`,
        );
        continue;
      }
    } else {
      unavailableCount += 1;
    }

    validSnapshotCount += 1;
  }

  return {
    ok: errors.length === 0,
    validModelCount,
    validSnapshotCount,
    unavailableCount,
    errors,
  };
}

/**
 * Generates immutable append-only changelog entries comparing previous and next pricing snapshots.
 */
export function computeSnapshotChangeLogs(params: {
  previousSnapshots: Record<string, PricingSnapshot>;
  nextSnapshots: Record<string, PricingSnapshot>;
  recordedAt: string;
  reason?: string;
}): PricingChangeLog[] {
  const {
    previousSnapshots,
    nextSnapshots,
    recordedAt,
    reason = "Controlled pricing verification refresh",
  } = params;

  const logs: PricingChangeLog[] = [];

  for (const [modelSlug, next] of Object.entries(nextSnapshots)) {
    const prev = previousSnapshots[modelSlug];
    if (!prev) {
      logs.push({
        changeId: `chg_${next.snapshotId}_${modelSlug}_added`,
        snapshotId: next.snapshotId,
        previousSnapshotId: null,
        modelSlug,
        providerId: next.providerId,
        changeType: "added",
        fieldChanged: "snapshot",
        previousValue: null,
        newValue:
          next.inputPer1mUsd !== null && next.outputPer1mUsd !== null
            ? `$${next.inputPer1mUsd}/$${next.outputPer1mUsd}`
            : "unavailable",
        effectiveDate: next.effectiveDate,
        recordedAt,
        sourceUrl: next.sourceUrl,
        reason,
      });
      continue;
    }

    if (prev.availability !== next.availability) {
      logs.push({
        changeId: `chg_${next.snapshotId}_${modelSlug}_availability`,
        snapshotId: next.snapshotId,
        previousSnapshotId: prev.snapshotId,
        modelSlug,
        providerId: next.providerId,
        changeType: "availability_updated",
        fieldChanged: "availability",
        previousValue: prev.availability,
        newValue: next.availability,
        effectiveDate: next.effectiveDate,
        recordedAt,
        sourceUrl: next.sourceUrl,
        reason,
      });
    }

    for (const field of TRACKED_PRICE_FIELDS) {
      const oldVal = prev[field];
      const newVal = next[field];
      if (oldVal !== newVal) {
        logs.push({
          changeId: `chg_${next.snapshotId}_${modelSlug}_${field}`,
          snapshotId: next.snapshotId,
          previousSnapshotId: prev.snapshotId,
          modelSlug,
          providerId: next.providerId,
          changeType: "price_updated",
          fieldChanged: field,
          previousValue: oldVal === null ? "unavailable" : String(oldVal),
          newValue: newVal === null ? "unavailable" : String(newVal),
          effectiveDate: next.effectiveDate,
          recordedAt,
          sourceUrl: next.sourceUrl,
          reason,
        });
      }
    }
  }

  return logs;
}
