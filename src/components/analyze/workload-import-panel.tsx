"use client";

import * as React from "react";
import { FileSpreadsheet, KeyRound, Loader2, Upload } from "lucide-react";
import {
  parseBillingExportCsv,
  parseGenericWorkloadCsv,
  parseWorkloadJson,
} from "@/lib/intake/importers";
import type { WorkloadLineInput } from "@/lib/schemas/workload";
import type {
  ProviderId,
  RankingObjective,
  SupportedCurrency,
} from "@/lib/schemas/workload-constants";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const SAMPLE_CSV_SNIPPET = `label,provider,model,monthly_requests,avg_input_tokens,avg_output_tokens,task_type,quality_requirement,repeated_prefix_share,batch_eligible_share,region
Support Chat,openai,gpt-4o,40000,2500,500,chat,good_enough,50%,0%,global
Ticket Classifier,openai,gpt-4o,200000,700,60,classification_extraction,cheapest_that_works,40%,90%,global`;

export function WorkloadImportPanel({
  onImported,
}: {
  onImported: (result: {
    lines: readonly WorkloadLineInput[];
    intakeMode: "csv_upload" | "json_import" | "billing_export" | "provider_usage_api";
    currency?: SupportedCurrency;
    rankingObjective?: RankingObjective;
    warnings: readonly string[];
    summaryLabel: string;
  }) => void;
}) {
  const [sourceTab, setSourceTab] = React.useState<
    "csv" | "json" | "billing" | "api"
  >("csv");
  const [rawText, setRawText] = React.useState("");
  const [billingHint, setBillingHint] = React.useState<
    "auto" | "openai" | "anthropic" | "aws_bedrock"
  >("auto");
  const [syncProvider, setSyncProvider] = React.useState<"openai" | "anthropic">(
    "openai",
  );
  const [syncKey, setSyncKey] = React.useState("");
  const [syncDays, setSyncDays] = React.useState("30");
  const [syncing, setSyncing] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const text = await file.text();
    setRawText(text);
    if (file.name.toLowerCase().endsWith(".json")) {
      setSourceTab("json");
    }
  }

  function handleParseText() {
    setErrorMsg(null);
    if (!rawText.trim()) {
      setErrorMsg("Upload a file or paste CSV / JSON contents first.");
      return;
    }

    if (sourceTab === "json") {
      const parsed = parseWorkloadJson(rawText);
      if (!parsed.ok) {
        setErrorMsg(parsed.errors.join(" "));
        return;
      }
      onImported({
        lines: parsed.lines,
        intakeMode: "json_import",
        currency: parsed.currency,
        rankingObjective: parsed.rankingObjective,
        warnings: parsed.warnings,
        summaryLabel: `JSON import (${parsed.lines.length} workload line${parsed.lines.length === 1 ? "" : "s"})`,
      });
      return;
    }

    if (sourceTab === "billing") {
      const parsed = parseBillingExportCsv(rawText, billingHint);
      if (!parsed.ok) {
        setErrorMsg(parsed.errors.join(" "));
        return;
      }
      onImported({
        lines: parsed.lines,
        intakeMode: "billing_export",
        warnings: parsed.warnings,
        summaryLabel: `${parsed.formatDetected.replace("billing_", "").toUpperCase()} billing CSV (${parsed.lines.length} endpoint${parsed.lines.length === 1 ? "" : "s"})`,
      });
      return;
    }

    const parsed = parseGenericWorkloadCsv(rawText);
    if (!parsed.ok) {
      setErrorMsg(parsed.errors.join(" "));
      return;
    }
    onImported({
      lines: parsed.lines,
      intakeMode: "csv_upload",
      warnings: parsed.warnings,
      summaryLabel: `CSV upload (${parsed.lines.length} workload line${parsed.lines.length === 1 ? "" : "s"})`,
    });
  }

  async function handleUsageSync() {
    setErrorMsg(null);
    if (syncKey.trim().length < 12) {
      setErrorMsg("Enter a valid read-only organization/usage API credential.");
      return;
    }

    setSyncing(true);
    try {
      const res = await fetch("/api/providers/usage-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: syncProvider as ProviderId,
          apiKey: syncKey.trim(),
          days: Number(syncDays) || 30,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        lines?: WorkloadLineInput[];
        warnings?: string[];
        message?: string;
        error?: { message?: string };
      };

      if (!res.ok || !data.ok || !data.lines?.length) {
        setErrorMsg(
          data.message ??
            data.error?.message ??
            "Could not sync verified usage records from provider.",
        );
        return;
      }

      setSyncKey("");
      onImported({
        lines: data.lines,
        intakeMode: "provider_usage_api",
        warnings: data.warnings ?? [],
        summaryLabel: `${syncProvider.toUpperCase()} read-only usage API (${data.lines.length} model${data.lines.length === 1 ? "" : "s"})`,
      });
    } catch {
      setErrorMsg("Network error contacting read-only usage sync endpoint.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-4 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-2">
          <FileSpreadsheet
            className="h-4 w-4 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Import CSV, JSON, Provider Billing Export, or Read-Only API Usage
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1 rounded-sm border border-[var(--border-default)] bg-[var(--bg-surface-muted)] p-0.5">
          {(
            [
              ["csv", "CSV Table"],
              ["json", "JSON"],
              ["billing", "Billing Export CSV"],
              ["api", "Usage API Sync"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSourceTab(id);
                setErrorMsg(null);
              }}
              className={cn(
                "cursor-pointer rounded-xs px-2.5 py-1 text-xs font-medium transition-colors",
                sourceTab === id
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {sourceTab === "api" ? (
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            Optional read-only sync for providers offering official organization
            usage endpoints (OpenAI Usage API, Anthropic Usage Report API). Keys
            are sent over TLS for this single request only and are never saved in
            plain text. Providers without standardized usage APIs (AWS Bedrock,
            Google, Mistral, DeepSeek, Groq, Together, Fireworks) should use{" "}
            <strong className="text-[var(--text-primary)]">
              Billing Export CSV
            </strong>
            .
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Provider with usage API
              </label>
              <Select
                value={syncProvider}
                onValueChange={(v) => setSyncProvider(v as "openai" | "anthropic")}
              >
                <SelectTrigger aria-label="Usage API provider">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="openai">OpenAI (Org Usage API)</SelectItem>
                  <SelectItem value="anthropic">
                    Anthropic (Admin Usage API)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Read-only API key
              </label>
              <Input
                type="password"
                autoComplete="off"
                value={syncKey}
                onChange={(e) => setSyncKey(e.target.value)}
                placeholder={
                  syncProvider === "openai" ? "sk-admin-..." : "sk-ant-admin-..."
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Window (days)
              </label>
              <Input
                type="number"
                min={1}
                max={90}
                value={syncDays}
                onChange={(e) => setSyncDays(e.target.value)}
              />
            </div>
          </div>

          <Button
            type="button"
            variant="accent"
            disabled={syncing || syncKey.trim().length < 12}
            onClick={handleUsageSync}
          >
            {syncing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Querying usage API...
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Fetch verified usage
              </>
            )}
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Upload {sourceTab === "json" ? ".json" : ".csv"} file
              <input
                type="file"
                accept={sourceTab === "json" ? ".json,application/json" : ".csv,text/csv"}
                className="sr-only"
                onChange={handleFileSelect}
              />
            </label>

            {sourceTab === "csv" ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setRawText(SAMPLE_CSV_SNIPPET)}
              >
                Load sample CSV
              </Button>
            ) : null}

            {sourceTab === "billing" ? (
              <div className="w-52">
                <Select
                  value={billingHint}
                  onValueChange={(v) =>
                    setBillingHint(
                      v as "auto" | "openai" | "anthropic" | "aws_bedrock",
                    )
                  }
                >
                  <SelectTrigger aria-label="Billing CSV format">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Auto-detect billing format</SelectItem>
                    <SelectItem value="openai">OpenAI Usage Export</SelectItem>
                    <SelectItem value="anthropic">Anthropic Usage CSV</SelectItem>
                    <SelectItem value="aws_bedrock">AWS Bedrock CUR CSV</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </div>

          <Textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={
              sourceTab === "json"
                ? '[{"label":"Support Chat","provider":"openai","modelSlug":"gpt-4o","monthlyRequests":40000,"avgInputTokens":2500,"avgOutputTokens":500,"taskType":"chat"}]'
                : sourceTab === "billing"
                  ? "date,model,num_model_requests,input_tokens,output_tokens,input_cached_tokens"
                  : SAMPLE_CSV_SNIPPET
            }
            className="font-mono text-xs"
          />

          <Button type="button" variant="accent" size="sm" onClick={handleParseText}>
            Import into workload builder
          </Button>
        </div>
      )}

      {errorMsg ? (
        <Alert variant="error" title="Import validation error">
          {errorMsg}
        </Alert>
      ) : null}
    </div>
  );
}
