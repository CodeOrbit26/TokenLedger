import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const MIGRATIONS_DIR = path.join(process.cwd(), "supabase", "migrations");
const GRANT_MIGRATION = "202612200001_service_role_table_grants.sql";

function readGrantMigration(): string {
  return fs.readFileSync(path.join(MIGRATIONS_DIR, GRANT_MIGRATION), "utf8");
}

function stripSqlComments(sql: string): string {
  return sql
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("--"))
    .join("\n");
}

describe("202612200001_service_role_table_grants migration", () => {
  it("is chronologically ordered after 202612190003 as the 10th migration", () => {
    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    expect(files.length).toBeGreaterThanOrEqual(10);
    const grantIndex = files.indexOf(GRANT_MIGRATION);
    expect(grantIndex).toBe(9);
    expect(files[grantIndex - 1]).toBe(
      "202612190003_pricing_sources_fk_integrity.sql",
    );
  });

  it("grants only least-privilege access to service_role and touches no RLS or client roles", () => {
    const sql = stripSqlComments(readGrantMigration()).toLowerCase();

    // No policy, DDL, revoke, or client-role expansion
    expect(sql).not.toMatch(/\balter\s+table\b/);
    expect(sql).not.toMatch(/\bcreate\s+policy\b/);
    expect(sql).not.toMatch(/\bdrop\s+policy\b/);
    expect(sql).not.toMatch(/\brevoke\b/);
    expect(sql).not.toMatch(/\bto\s+anon\b/);
    expect(sql).not.toMatch(/\bto\s+authenticated\b/);
    expect(sql).not.toMatch(/\bto\s+public\b/);
    expect(sql).not.toMatch(/\bgrant\s+all\b/);

    // RPC-only tables remain isolated (no direct table grants)
    expect(sql).not.toContain("api_rate_limits");
    expect(sql).not.toContain("ai_daily_spend_ledger");

    // Every statement ends with `to service_role`
    const statements = sql
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    expect(statements.length).toBe(16);
    for (const stmt of statements) {
      expect(stmt.startsWith("grant ")).toBe(true);
      expect(stmt.endsWith("to service_role")).toBe(true);
    }
  });

  it("omits unnecessary UPDATE/DELETE on append-only and read-only tables", () => {
    const sql = stripSqlComments(readGrantMigration()).toLowerCase();

    const expected: Record<string, string> = {
      "public.model_catalogue": "grant select on table public.model_catalogue to service_role",
      "public.model_pricing": "grant select on table public.model_pricing to service_role",
      "public.model_quality_tiers": "grant select on table public.model_quality_tiers to service_role",
      "public.pricing_providers": "grant select on table public.pricing_providers to service_role",
      "public.public_reports_view": "grant select on table public.public_reports_view to service_role",
      "public.pricing_sources": "grant select, insert on table public.pricing_sources to service_role",
      "public.pricing_snapshots": "grant select, insert on table public.pricing_snapshots to service_role",
      "public.pricing_change_logs": "grant select, insert on table public.pricing_change_logs to service_role",
      "public.workloads": "grant select, insert, delete on table public.workloads to service_role",
      "public.workload_lines": "grant select, insert on table public.workload_lines to service_role",
      "public.reports": "grant select, insert, update, delete on table public.reports to service_role",
      "public.leads": "grant select, insert on table public.leads to service_role",
      "public.report_events": "grant select, insert on table public.report_events to service_role",
      "public.user_profiles": "grant select, insert, update, delete on table public.user_profiles to service_role",
      "public.provider_connections": "grant select, insert, update, delete on table public.provider_connections to service_role",
    };

    for (const stmt of Object.values(expected)) {
      expect(sql).toContain(stmt);
    }

    for (const seq of [
      "public.leads_id_seq",
      "public.pricing_snapshots_id_seq",
      "public.provider_connections_id_seq",
      "public.report_events_id_seq",
      "public.reports_id_seq",
      "public.workload_lines_id_seq",
      "public.workloads_id_seq",
    ]) {
      expect(sql).toContain(seq);
    }
    expect(sql).toContain("grant usage, select on sequence");
  });

  it("references only tables, views, and sequences declared in preceding migrations", () => {
    const precedingSql = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql") && f !== GRANT_MIGRATION)
      .sort()
      .map((f) => fs.readFileSync(path.join(MIGRATIONS_DIR, f), "utf8").toLowerCase())
      .join("\n");

    const objects = [
      "public.model_catalogue",
      "public.model_pricing",
      "public.model_quality_tiers",
      "public.pricing_providers",
      "public.public_reports_view",
      "public.pricing_sources",
      "public.pricing_snapshots",
      "public.pricing_change_logs",
      "public.workloads",
      "public.workload_lines",
      "public.reports",
      "public.leads",
      "public.report_events",
      "public.user_profiles",
      "public.provider_connections",
    ];

    for (const obj of objects) {
      const escaped = obj.replace(".", "\\.");
      expect(precedingSql).toMatch(
        new RegExp(`create\\s+(table\\s+if\\s+not\\s+exists|or\\s+replace\\s+view)\\s+${escaped}\\b`),
      );
    }

    // All 7 referenced sequences back GENERATED ALWAYS AS IDENTITY bigint columns
    for (const table of [
      "public.leads",
      "public.pricing_snapshots",
      "public.provider_connections",
      "public.report_events",
      "public.reports",
      "public.workload_lines",
      "public.workloads",
    ]) {
      const escaped = table.replace(".", "\\.");
      expect(precedingSql).toMatch(
        new RegExp(`create\\s+table\\s+if\\s+not\\s+exists\\s+${escaped}\\s*\\([\\s\\S]{0,120}?id\\s+bigint\\s+generated\\s+always\\s+as\\s+identity`),
      );
    }
  });
});
