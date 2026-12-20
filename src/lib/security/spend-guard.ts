import { getServerEnv } from "@/config/env";
import { getSupabaseServerClient } from "@/lib/db/supabase-server";
import { BudgetExceededError } from "@/lib/errors";

// Conservative per-request worst-case ceiling for gemini-2.5-flash with 2k char input + 1k output tokens.
export const WORST_CASE_INTAKE_COST_USD = 0.005;

interface DailyLedger {
  utcDate: string;
  spentUsd: number;
}

const memoryLedger: DailyLedger = {
  utcDate: getUtcDateString(),
  spentUsd: 0,
};

function getUtcDateString(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function resetIfNewUtcDay(): void {
  const today = getUtcDateString();
  if (memoryLedger.utcDate !== today) {
    memoryLedger.utcDate = today;
    memoryLedger.spentUsd = 0;
  }
}

export async function getUtcDailyAiSpendUsd(): Promise<number> {
  resetIfNewUtcDay();
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return memoryLedger.spentUsd;
  }

  const startOfUtcDay = `${getUtcDateString()}T00:00:00.000Z`;
  const { data, error } = await supabase
    .from("report_events")
    .select("estimated_cost_usd")
    .eq("event_type", "ai_intake_parse")
    .gte("created_at", startOfUtcDay);

  if (error || !data) {
    return memoryLedger.spentUsd;
  }

  const persistedTotal = data.reduce(
    (sum, row) => sum + Number(row.estimated_cost_usd ?? 0),
    0,
  );
  return Math.max(memoryLedger.spentUsd, persistedTotal);
}

export async function assertAndReserveAiBudget(
  estimatedMaxUsd: number = WORST_CASE_INTAKE_COST_USD,
): Promise<void> {
  const env = getServerEnv();
  const dailyBudget = Math.min(5.0, env.AI_DAILY_BUDGET_USD);
  const supabase = getSupabaseServerClient();

  if (supabase) {
    try {
      const { data, error } = await supabase.rpc("reserve_ai_daily_spend", {
        p_spend_date: getUtcDateString(),
        p_daily_budget_usd: dailyBudget,
        p_estimated_cost_usd: estimatedMaxUsd,
      });

      if (!error && Array.isArray(data) && data[0]) {
        const row = data[0] as { allowed: boolean; spent_usd: number };
        if (!row.allowed) {
          throw new BudgetExceededError(
            "Daily AI intake budget ($5.00/day safety cap) has been reached. Please use the manual workload builder below.",
          );
        }
        resetIfNewUtcDay();
        memoryLedger.spentUsd = Math.max(memoryLedger.spentUsd, Number(row.spent_usd));
        return;
      }
    } catch (err) {
      if (err instanceof BudgetExceededError) throw err;
    }
  }

  const currentSpend = await getUtcDailyAiSpendUsd();

  if (currentSpend + estimatedMaxUsd > dailyBudget) {
    throw new BudgetExceededError(
      "Daily AI intake budget ($5.00/day safety cap) has been reached. Please use the manual workload builder below.",
    );
  }

  // Reserve optimistically in-process to protect concurrent burst calls.
  resetIfNewUtcDay();
  memoryLedger.spentUsd += estimatedMaxUsd;
}

export function reconcileReservedAiSpend(
  reservedUsd: number,
  actualUsd: number,
): void {
  resetIfNewUtcDay();
  memoryLedger.spentUsd = Math.max(
    0,
    memoryLedger.spentUsd - reservedUsd + actualUsd,
  );
}

export function resetSpendLedgerForTests(): void {
  memoryLedger.utcDate = getUtcDateString();
  memoryLedger.spentUsd = 0;
}
