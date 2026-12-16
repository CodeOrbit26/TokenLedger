"use client";

import * as React from "react";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { SPEND_BANDS } from "@/lib/schemas/lead";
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

const SPEND_BAND_LABELS: Record<(typeof SPEND_BANDS)[number], string> = {
  under_500: "Under $500 / mo",
  "500_to_2500": "$500 – $2,500 / mo",
  "2500_to_10000": "$2,500 – $10,000 / mo",
  "10000_to_50000": "$10,000 – $50,000 / mo",
  over_50000: "Over $50,000 / mo",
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
    emailSent: boolean;
    alreadySaved: boolean;
    emailErrorReason?: string;
    reportUrl: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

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
        emailSent?: boolean;
        alreadySaved?: boolean;
        emailErrorReason?: string;
        reportUrl?: string;
        error?: { message?: string };
      };

      if (!response.ok) {
        setErrorMessage(
          payload.error?.message ?? "Could not save your report request.",
        );
        return;
      }

      setSavedResult({
        emailSent: Boolean(payload.emailSent),
        alreadySaved: Boolean(payload.alreadySaved),
        emailErrorReason: payload.emailErrorReason,
        reportUrl: payload.reportUrl ?? `/results/${reportPublicId}`,
      });
      pushToast({
        title: payload.alreadySaved ? "Already saved" : "Report saved",
        description: payload.emailSent
          ? "Check your inbox for a direct link to this report."
          : "Your preference is saved cleanly.",
        variant: "success",
      });
    } catch {
      setErrorMessage("Network error while saving your report.");
    } finally {
      setSubmitting(false);
    }
  }

  const heading =
    savingsBand === "minimal"
      ? "Tell me when prices drop for my stack"
      : savingsBand === "high"
        ? `Save report & explore ${brandConfig.ownerName} committed rates`
        : "Save & email this report";

  const description =
    savingsBand === "minimal"
      ? "Your workload is already lean. Leave your email and we will notify you only when provider token rates shift enough to unlock real savings."
      : `Receive a direct link to this report in your inbox. Optional fields help ${brandConfig.ownerName} size committed-capacity discounts.`;

  return (
    <Card id="save-report">
      <CardHeader>
        <div className="flex items-center gap-2 text-[#0f766e]">
          <Mail className="h-4 w-4" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wider">
            {savingsBand === "minimal" ? "Price-Drop Alerts" : "Save Report"}
          </span>
        </div>
        <CardTitle>{heading}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent>
        {savedResult ? (
          <Alert
            variant="success"
            title={
              savedResult.alreadySaved
                ? "Report already saved for this email"
                : "Saved successfully"
            }
          >
            <div className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span>
                {savedResult.alreadySaved
                  ? "We already recorded this email for this report—no duplicate email sent."
                  : savedResult.emailSent
                    ? "We sent your report summary and direct link via Resend."
                    : savedResult.emailErrorReason
                      ? "Your report and contact preferences were saved safely, though transactional email delivery could not be completed right now."
                      : "Your report and preferences were saved (outbound email is inactive when the mail provider is unconfigured)."}
              </span>
            </div>
          </Alert>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Spam honeypot field */}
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
                  className="mb-1.5 block text-xs font-medium text-slate-700"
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
                  className="mb-1.5 block text-xs font-medium text-slate-700"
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
                  className="mb-1.5 block text-xs font-medium text-slate-700"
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
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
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

            <div className="space-y-2 pt-1 text-xs text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertOptIn}
                  onChange={(e) => setAlertOptIn(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#0d9488]"
                />
                <span>
                  Notify me when provider pricing changes for models in this
                  report
                </span>
              </label>

              {savingsBand !== "minimal" ? (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consultationRequested}
                    onChange={(e) => setConsultationRequested(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#0d9488]"
                  />
                  <span>
                    Request a 15-minute {brandConfig.ownerName} committed-capacity
                    walkthrough (additional 20% off)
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
