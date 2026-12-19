import fs from "fs/promises";
import path from "path";
import { MODEL_CATALOGUE } from "@/lib/catalog/models";
import {
  MODEL_PRICING_REGISTRY,
  PRICING_SNAPSHOT_ID,
  PRICING_VERSION,
} from "@/lib/catalog/pricing";
import { PRICING_SOURCES } from "@/lib/catalog/providers";
import type {
  PricingChangeLog,
  PricingModel,
  PricingSnapshot,
  PricingSource,
} from "@/lib/catalog/types";
import {
  computeSnapshotChangeLogs,
  validatePricingCatalog,
} from "@/lib/catalog/validation";
import { getSupabaseServerClient } from "@/lib/db/supabase-server";
import { logEvent } from "@/lib/logger";

export interface IngestionExecutionResult {
  readonly ok: boolean;
  readonly snapshotId: string;
  readonly pricingVersion: string;
  readonly snapshotsPersisted: number;
  readonly changeLogsRecorded: number;
  readonly storageBackend: "supabase" | "local_file" | "validation_only";
  readonly errors: readonly string[];
}

interface LocalPricingHistoryStore {
  readonly snapshots: PricingSnapshot[];
  readonly changeLogs: PricingChangeLog[];
}

const LOCAL_DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", ".local-data")
  : path.join(process.cwd(), ".local-data");
const LOCAL_PRICING_HISTORY_PATH = path.join(
  LOCAL_DATA_DIR,
  "pricing-history.json",
);

async function appendPricingHistoryLocally(
  snapshots: readonly PricingSnapshot[],
  changeLogs: readonly PricingChangeLog[],
): Promise<number> {
  await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
  let store: LocalPricingHistoryStore = { snapshots: [], changeLogs: [] };
  try {
    const raw = await fs.readFile(LOCAL_PRICING_HISTORY_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalPricingHistoryStore>;
    store = {
      snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
      changeLogs: Array.isArray(parsed.changeLogs) ? parsed.changeLogs : [],
    };
  } catch {
    // Initialize fresh immutable ledger on first write
  }

  const existingKeys = new Set(
    store.snapshots.map((s) => `${s.snapshotId}::${s.modelSlug}`),
  );
  const existingChangeIds = new Set(store.changeLogs.map((c) => c.changeId));

  const newSnapshots = snapshots.filter(
    (s) => !existingKeys.has(`${s.snapshotId}::${s.modelSlug}`),
  );
  const newLogs = changeLogs.filter((c) => !existingChangeIds.has(c.changeId));

  if (newSnapshots.length > 0 || newLogs.length > 0) {
    const updated: LocalPricingHistoryStore = {
      snapshots: [...store.snapshots, ...newSnapshots],
      changeLogs: [...store.changeLogs, ...newLogs],
    };
    const tmpPath = `${LOCAL_PRICING_HISTORY_PATH}.${process.pid}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(updated, null, 2), "utf8");
    await fs.rename(tmpPath, LOCAL_PRICING_HISTORY_PATH);
  }

  return newSnapshots.length;
}

/**
 * Server-only controlled pricing ingestion. Validates and appends a pricing snapshot
 * into immutable storage without overwriting history.
 */
export async function runControlledPricingIngestion(params?: {
  models?: readonly PricingModel[];
  nextSnapshots?: Record<string, PricingSnapshot>;
  previousSnapshots?: Record<string, PricingSnapshot>;
  sources?: readonly PricingSource[];
  persist?: boolean;
  reason?: string;
}): Promise<IngestionExecutionResult> {
  const models = params?.models ?? MODEL_CATALOGUE;
  const nextSnapshots = params?.nextSnapshots ?? MODEL_PRICING_REGISTRY;
  const previousSnapshots = params?.previousSnapshots ?? {};
  const sources = params?.sources ?? PRICING_SOURCES;
  const persist = params?.persist ?? true;
  const recordedAt = new Date().toISOString();

  const validation = validatePricingCatalog(models, nextSnapshots);
  if (!validation.ok) {
    return {
      ok: false,
      snapshotId: PRICING_SNAPSHOT_ID,
      pricingVersion: PRICING_VERSION,
      snapshotsPersisted: 0,
      changeLogsRecorded: 0,
      storageBackend: "validation_only",
      errors: validation.errors,
    };
  }

  const snapshotList = Object.values(nextSnapshots);
  const activeSnapshotId = snapshotList[0]?.snapshotId ?? PRICING_SNAPSHOT_ID;
  const activeVersion = snapshotList[0]?.pricingVersion ?? PRICING_VERSION;

  const changeLogs =
    Object.keys(previousSnapshots).length > 0
      ? computeSnapshotChangeLogs({
          previousSnapshots,
          nextSnapshots,
          recordedAt,
          reason: params?.reason,
        })
      : [];

  if (!persist) {
    return {
      ok: true,
      snapshotId: activeSnapshotId,
      pricingVersion: activeVersion,
      snapshotsPersisted: snapshotList.length,
      changeLogsRecorded: changeLogs.length,
      storageBackend: "validation_only",
      errors: [],
    };
  }

  const supabase = getSupabaseServerClient();
  if (supabase) {
    try {
      // Step 1: Ensure every referenced pricing_source exists before inserting snapshots (FK integrity).
      // ignoreDuplicates: true guarantees existing official verification records are never overwritten.
      const referencedSourceIds = new Set(snapshotList.map((s) => s.sourceId));
      const sourceRows = sources
        .filter((src) => referencedSourceIds.has(src.sourceId))
        .map((src) => ({
          source_id: src.sourceId,
          provider_id: src.providerId,
          title: src.title,
          official_url: src.officialUrl,
          verification_method: src.verificationMethod,
          last_checked_at: src.lastCheckedAt,
          notes: src.notes,
        }));

      const missingSourceIds = [...referencedSourceIds].filter(
        (id) => !sourceRows.some((r) => r.source_id === id),
      );
      if (missingSourceIds.length > 0) {
        const msg = `Missing pricing source records for snapshot FK references: ${missingSourceIds.join(", ")}`;
        logEvent("error", "pricing.ingestion.missing_sources", {
          missingSourceIds,
        });
        return {
          ok: false,
          snapshotId: activeSnapshotId,
          pricingVersion: activeVersion,
          snapshotsPersisted: 0,
          changeLogsRecorded: 0,
          storageBackend: "supabase",
          errors: [msg],
        };
      }

      if (sourceRows.length > 0) {
        const { error: sourceError } = await supabase
          .from("pricing_sources")
          .upsert(sourceRows, {
            onConflict: "source_id",
            ignoreDuplicates: true,
          });

        if (sourceError) {
          logEvent("error", "pricing.ingestion.sources_failed", {
            error: sourceError.message,
          });
          return {
            ok: false,
            snapshotId: activeSnapshotId,
            pricingVersion: activeVersion,
            snapshotsPersisted: 0,
            changeLogsRecorded: 0,
            storageBackend: "supabase",
            errors: [`Failed to persist pricing_sources: ${sourceError.message}`],
          };
        }
      }

      // Step 2: Append pricing snapshots without overwriting historical records.
      const rows = snapshotList.map((s) => ({
        snapshot_id: s.snapshotId,
        pricing_version: s.pricingVersion,
        model_slug: s.modelSlug,
        provider_id: s.providerId,
        pricing_unit: s.pricingUnit,
        currency: s.currency,
        availability: s.availability,
        input_per_1m_usd: s.inputPer1mUsd,
        output_per_1m_usd: s.outputPer1mUsd,
        cached_input_read_per_1m_usd: s.cachedInputReadPer1mUsd,
        cached_input_write_per_1m_usd: s.cachedInputWritePer1mUsd,
        cache_min_prefix_tokens: s.cacheMinPrefixTokens,
        batch_input_per_1m_usd: s.batchInputPer1mUsd,
        batch_output_per_1m_usd: s.batchOutputPer1mUsd,
        batch_discount_rate: s.batchDiscountRate,
        pricing_conditions: s.pricingConditions,
        effective_date: s.effectiveDate,
        last_verified_at: s.lastVerifiedAt,
        source_id: s.sourceId,
        source_url: s.sourceUrl,
      }));

      const { error: snapError } = await supabase
        .from("pricing_snapshots")
        .upsert(rows, {
          onConflict: "snapshot_id,model_slug",
          ignoreDuplicates: true,
        });

      if (snapError) {
        logEvent("error", "pricing.ingestion.snapshots_failed", {
          error: snapError.message,
        });
        return {
          ok: false,
          snapshotId: activeSnapshotId,
          pricingVersion: activeVersion,
          snapshotsPersisted: 0,
          changeLogsRecorded: 0,
          storageBackend: "supabase",
          errors: [`Failed to persist pricing_snapshots: ${snapError.message}`],
        };
      }

      // Step 3: Append pricing change logs and surface any DB error explicitly.
      if (changeLogs.length > 0) {
        const { error: logError } = await supabase
          .from("pricing_change_logs")
          .upsert(
            changeLogs.map((c) => ({
              change_id: c.changeId,
              snapshot_id: c.snapshotId,
              previous_snapshot_id: c.previousSnapshotId,
              model_slug: c.modelSlug,
              provider_id: c.providerId,
              change_type: c.changeType,
              field_changed: c.fieldChanged,
              previous_value: c.previousValue,
              new_value: c.newValue,
              effective_date: c.effectiveDate,
              recorded_at: c.recordedAt,
              source_url: c.sourceUrl,
              reason: c.reason,
            })),
            { onConflict: "change_id", ignoreDuplicates: true },
          );

        if (logError) {
          logEvent("error", "pricing.ingestion.changelogs_failed", {
            error: logError.message,
          });
          return {
            ok: false,
            snapshotId: activeSnapshotId,
            pricingVersion: activeVersion,
            snapshotsPersisted: snapshotList.length,
            changeLogsRecorded: 0,
            storageBackend: "supabase",
            errors: [`Failed to persist pricing_change_logs: ${logError.message}`],
          };
        }
      }

      return {
        ok: true,
        snapshotId: activeSnapshotId,
        pricingVersion: activeVersion,
        snapshotsPersisted: snapshotList.length,
        changeLogsRecorded: changeLogs.length,
        storageBackend: "supabase",
        errors: [],
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : "unknown database error";
      logEvent("error", "pricing.ingestion.supabase_exception", {
        error: msg,
      });
      return {
        ok: false,
        snapshotId: activeSnapshotId,
        pricingVersion: activeVersion,
        snapshotsPersisted: 0,
        changeLogsRecorded: 0,
        storageBackend: "supabase",
        errors: [`Supabase pricing ingestion exception: ${msg}`],
      };
    }
  }

  // Never silently fall back to ephemeral /tmp local files in production deployments.
  if (process.env.VERCEL) {
    const msg =
      "Supabase server credentials are required for pricing ingestion in production (local file fallback disabled).";
    logEvent("error", "pricing.ingestion.unconfigured_production", {});
    return {
      ok: false,
      snapshotId: activeSnapshotId,
      pricingVersion: activeVersion,
      snapshotsPersisted: 0,
      changeLogsRecorded: 0,
      storageBackend: "validation_only",
      errors: [msg],
    };
  }

  const localCount = await appendPricingHistoryLocally(
    snapshotList,
    changeLogs,
  );
  return {
    ok: true,
    snapshotId: activeSnapshotId,
    pricingVersion: activeVersion,
    snapshotsPersisted: localCount,
    changeLogsRecorded: changeLogs.length,
    storageBackend: "local_file",
    errors: [],
  };
}
