"use client";

import * as React from "react";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

const SPEND_BANDS = [
  "under_1k",
  "1k_to_5k",
  "5k_to_25k",
  "25k_plus",
] as const;

const SPEND_BAND_LABELS: Record<(typeof SPEND_BANDS)[number], string> = {
  under_1k: "Under $1,000 / month",
  "1k_to_5k": "$1,000 – $5,000 / month",
  "5k_to_25k": "$5,000 – $25,000 / month",
  "25k_plus": "$25,000+ / month",
};

export function LeadCaptureCard({
  reportPublicId,
  savingsBand,
}: {
  reportPublicId: string;
  savingsBand: "high" | "standard" | "minimal";
}) {
  const { pushToast } = useToast();
  const [email, setEmail] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [role, setRole] = React.useState("");
  const [monthlySpendBand, setMonthlySpendBand] = React.useState<
    (typeof SPEND_BANDS)[number] | ""
  >("");
  const [alertOptIn, setAlertOptIn] = React.useState(
    savingsBand === "minimal",
  );
  const [consultationRequested, setConsultationRequested] = React.useState(
    savingsBand === "high",
  );
  const [website, setWebsite] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [savedResult, setSavedResult] = React.useState<{
    alreadySaved: boolean;
    emailSent: boolean;
    emailErrorReason?: string;
  } | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportPublicId,
          email,
          companyName,
          role,
          monthlySpendBand: monthlySpendBand || undefined,
          alertOptIn,
          consultationRequested,
          website,
        }),
      });

      const payload = (await response.json()) as {
        alreadySaved?: boolean;
        emailSent?: boolean;
        emailErrorReason?: string;
        error?: { message?: string };
      };

      if (!response.ok) {
        setErrorMessage(
          payload.error?.message ?? "Please verify your email and try again.",
        );
        return;
      }

      setSavedResult({
        alreadySaved: Boolean(payload.alreadySaved),
        emailSent: Boolean(payload.emailSent),
        emailErrorReason: payload.emailErrorReason,
      });

      pushToast({
        title: payload.alreadySaved
          ? "Already saved"
          : payload.emailSent
            ? "Report emailed"
            : payload.emailErrorReason
              ? "Saved — email failed"
              : "Preferences saved",
        description: payload.emailSent
          ? "Check your inbox for your full cost optimization link."
          : payload.emailErrorReason
            ? "Report saved, though outbound email delivery returned an error."
            : "Saved without sending email (mail provider is not configured).",
        variant: payload.emailSent ? "success" : "default",
      });
    } catch {
      setErrorMessage("Network error while submitting. Your report remains accessible.");
    } finally {
      setSubmitting(false);
    }
  }

  const heading =
    savingsBand === "minimal"
      ? "Get notified if model prices drop"
      : savingsBand === "high"
        ? `Save this report & unlock ${brandConfig.ownerName} committed capacity`
        : "Save & email this report";

  const description =
    savingsBand === "minimal"
      ? "Your workload is already lean. Leave your email and we will notify you only when provider rates shift enough to matter."
      : `Receive a direct link to this report in your inbox. Optional context helps ${brandConfig.ownerName} size committed-capacity quotes.`;

  return (
    <Card id="save-report" className="scroll-mt-16">
      <CardHeader className="border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2 text-[var(--text-muted)]">
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-xs font-medium">
            {savingsBand === "minimal" ? "Price-drop alerts" : "Save report"}
          </span>
        </div>
        <CardTitle>{heading}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent className="pt-5">
        {savedResult ? (
          <Alert
            variant={
              savedResult.emailSent
                ? "success"
                : savedResult.emailErrorReason
                  ? "warning"
                  : "info"
            }
            title={
              savedResult.alreadySaved
                ? "Report already saved for this email"
                : savedResult.emailSent
                  ? "Report emailed successfully"
                  : savedResult.emailErrorReason
                    ? "Saved — email delivery failed"
                    : "Preferences saved (email delivery not configured)"
            }
          >
            <div className="flex items-start gap-2">
              {savedResult.emailSent ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success-text)]"
                  aria-hidden="true"
                />
              ) : null}
              <span>
                {savedResult.alreadySaved
                  ? "We already recorded this email for this report—no duplicate email sent."
                  : savedResult.emailSent
                    ? "We sent your report summary and direct link via Resend."
                    : savedResult.emailErrorReason
                      ? "Your report and contact preferences were saved safely, though transactional email delivery could not be completed right now."
                      : "Your report and preferences were saved locally/in storage. No email was sent because RESEND_API_KEY is not configured in this environment."}
              </span>
            </div>
          </Alert>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="hidden"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="lead-email"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Work or personal email *
                </label>
                <Input
                  id="lead-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="founder@company.com"
                />
              </div>

              <div>
                <label
                  htmlFor="lead-company"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Company name (optional)
                </label>
                <Input
                  id="lead-company"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme AI"
                />
              </div>

              <div>
                <label
                  htmlFor="lead-role"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Role (optional)
                </label>
                <Input
                  id="lead-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="CTO / AI Infra Lead"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Monthly LLM spend band (optional)
                </label>
                <Select
                  value={monthlySpendBand}
                  onValueChange={(v) =>
                    setMonthlySpendBand(v as (typeof SPEND_BANDS)[number])
                  }
                >
                  <SelectTrigger aria-label="Monthly LLM spend band">
                    <SelectValue placeholder="Select spend range" />
                  </SelectTrigger>
                  <SelectContent>
                    {SPEND_BANDS.map((band) => (
                      <SelectItem key={band} value={band}>
                        {SPEND_BAND_LABELS[band]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2 pt-1 text-xs text-[var(--text-secondary)]">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={alertOptIn}
                  onChange={(e) => setAlertOptIn(e.target.checked)}
                  className="h-4 w-4 rounded-xs border-[var(--border-strong)] accent-[var(--accent-primary)]"
                />
                <span>
                  Notify me when provider pricing changes for models in this
                  report
                </span>
              </label>

              {savingsBand !== "minimal" ? (
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={consultationRequested}
                    onChange={(e) => setConsultationRequested(e.target.checked)}
                    className="h-4 w-4 rounded-xs border-[var(--border-strong)] accent-[var(--accent-primary)]"
                  />
                  <span>
                    Request a 15-minute {brandConfig.ownerName} committed-capacity
                    walkthrough (additional 20% scenario)
                  </span>
                </label>
              ) : null}
            </div>

            {errorMessage ? (
              <Alert variant="error" title="Could not submit">
                {errorMessage}
              </Alert>
            ) : null}

            <Button type="submit" variant="accent" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Sending...
                </>
              ) : savingsBand === "minimal" ? (
                "Subscribe to price-drop alerts"
              ) : (
                "Email me this report"
              )}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
