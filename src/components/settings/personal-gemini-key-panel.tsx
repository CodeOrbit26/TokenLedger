"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import {
  classifyIntakeClientException,
  classifyIntakeHttpResponse,
} from "@/lib/intake/parse-response";
import type { ExtractedWorkloadLine } from "@/lib/schemas/workload";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const STANDALONE_EXAMPLE =
  "We use GPT-4o for 40,000 customer support chats per month and classify 200,000 tickets nightly.";

export function PersonalGeminiKeyPanel({
  sharedAiConfigured,
  dailyBudgetUsd = 5,
  descriptionOverride,
  compact = false,
  onExtracted,
  onClose,
}: {
  sharedAiConfigured: boolean;
  dailyBudgetUsd?: number;
  descriptionOverride?: string;
  compact?: boolean;
  onExtracted?: (result: {
    lines: ExtractedWorkloadLine[];
    notes: string;
  }) => void;
  onClose?: () => void;
}) {
  const [apiKey, setApiKey] = React.useState("");
  const [showKey, setShowKey] = React.useState(false);
  const [localDescription, setLocalDescription] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorAlert, setErrorAlert] = React.useState<{
    title: string;
    message: string;
  } | null>(null);
  const [successSummary, setSuccessSummary] = React.useState<{
    lineCount: number;
    notes: string;
  } | null>(null);

  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const clearKeyFromMemory = React.useCallback(() => {
    setApiKey("");
    setShowKey(false);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }, []);

  // Ensure navigation or unmount destroys any unconsumed key immediately.
  React.useEffect(() => {
    return () => {
      clearKeyFromMemory();
    };
  }, [clearKeyFromMemory]);

  const effectiveDescription = (descriptionOverride ?? localDescription).trim();

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorAlert(null);
    setSuccessSummary(null);

    const keyToUse = apiKey.trim();
    if (!keyToUse) {
      setErrorAlert({
        title: "API key required",
        message: "Enter your Google Gemini API key to run a single request.",
      });
      return;
    }
    if (effectiveDescription.length < 12) {
      setErrorAlert({
        title: "Workload description required",
        message:
          "Enter at least 12 characters describing your LLM usage before submitting.",
      });
      return;
    }

    // Clear the input and in-memory key state immediately on submission.
    clearKeyFromMemory();
    setSubmitting(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 15_000);

    let response: Response;
    let rawBody: string;
    try {
      response = await fetch("/api/intake/parse", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": keyToUse,
        },
        body: JSON.stringify({
          description: descriptionOverride ?? localDescription,
        }),
        signal: controller.signal,
      });
      rawBody = await response.text();
    } catch (error) {
      setErrorAlert(classifyIntakeClientException(error));
      setSubmitting(false);
      return;
    } finally {
      window.clearTimeout(timeoutId);
      clearKeyFromMemory();
    }

    const outcome = classifyIntakeHttpResponse({
      ok: response.ok,
      status: response.status,
      rawBody,
    });

    setSubmitting(false);

    if (!outcome.ok) {
      setErrorAlert({
        title: outcome.alert.title,
        message: outcome.alert.message,
      });
      return;
    }

    setSuccessSummary({
      lineCount: outcome.lines.length,
      notes: outcome.notes,
    });

    onExtracted?.({
      lines: outcome.lines,
      notes: outcome.notes,
    });
  }

  return (
    <section
      aria-labelledby="personal-gemini-key-heading"
      className={
        compact
          ? "space-y-4 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-4"
          : "space-y-5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <KeyRound
              className="h-4 w-4 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <h2
              id="personal-gemini-key-heading"
              className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]"
            >
              Personal Gemini API Key
            </h2>
          </div>
          <p className="max-w-xl text-[13.5px] leading-relaxed text-[var(--text-muted)]">
            If TokenLedger&apos;s shared AI service is unavailable or reaches its
            usage limit, you can temporarily use your own Gemini API key.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)]">
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                sharedAiConfigured ? "bg-[var(--positive)]" : "bg-[var(--warning)]"
              }`}
            />
            {sharedAiConfigured
              ? `Shared AI available ($${dailyBudgetUsd.toFixed(0)}/day cap)`
              : "Shared AI unavailable"}
          </span>
          {onClose ? (
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-md border border-[var(--warning-border)] bg-[var(--warning-soft)] p-3 text-[12.5px] leading-relaxed text-[var(--warning-text)]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-medium">
            Google may charge you for API usage according to your own account and
            plan.
          </p>
          <p>
            Your key is kept in page memory for one attempt only. It is never
            saved to Supabase, localStorage, sessionStorage, cookies, URL
            parameters, or logs — and is cleared immediately after submission or
            when you refresh/leave this page.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
        <div>
          <label
            htmlFor={compact ? "inline-personal-gemini-key" : "settings-personal-gemini-key"}
            className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]"
          >
            Temporary Gemini API key (single use)
          </label>
          <div className="flex items-center gap-2">
            <Input
              ref={inputRef}
              id={compact ? "inline-personal-gemini-key" : "settings-personal-gemini-key"}
              name="personal-gemini-key-ephemeral"
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Paste your Gemini API key (never saved)"
              autoComplete="off"
              spellCheck={false}
              data-1p-ignore="true"
              data-lpignore="true"
              className="font-mono text-[13px]"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={showKey ? "Hide API key" : "Show API key"}
              onClick={() => setShowKey((prev) => !prev)}
            >
              {showKey ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>

        {descriptionOverride === undefined ? (
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="settings-personal-description"
                className="text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Workload description to parse (optional single test)
              </label>
              <button
                type="button"
                onClick={() => setLocalDescription(STANDALONE_EXAMPLE)}
                className="cursor-pointer text-[12px] text-[var(--text-muted)] underline-offset-2 hover:text-[var(--text-primary)] hover:underline"
              >
                Insert example text
              </button>
            </div>
            <Textarea
              id="settings-personal-description"
              value={localDescription}
              onChange={(e) => setLocalDescription(e.target.value)}
              maxLength={2000}
              rows={3}
              placeholder={STANDALONE_EXAMPLE}
            />
          </div>
        ) : null}

        {errorAlert ? (
          <Alert variant="warning" title={errorAlert.title}>
            {errorAlert.message}
          </Alert>
        ) : null}

        {successSummary ? (
          <Alert
            variant="success"
            title={`Extracted ${successSummary.lineCount} workload ${
              successSummary.lineCount === 1 ? "line" : "lines"
            }`}
          >
            <div className="space-y-1">
              <p>
                Your personal key succeeded and was immediately discarded from
                memory.
              </p>
              {successSummary.notes ? (
                <p className="text-xs opacity-90">{successSummary.notes}</p>
              ) : null}
            </div>
          </Alert>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Sent over HTTPS in header{" "}
            <span className="font-mono text-[11px]">x-gemini-api-key</span> · 0
            retries
          </p>
          <div className="flex items-center gap-2">
            {!compact ? (
              <Button asChild variant="outline" size="sm">
                <Link href="/analyze">Open analyzer</Link>
              </Button>
            ) : null}
            <Button
              type="submit"
              variant="accent"
              size="sm"
              disabled={submitting || !apiKey.trim()}
            >
              {submitting ? (
                <>
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  Using key once...
                </>
              ) : (
                "Use key for one extraction"
              )}
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}
