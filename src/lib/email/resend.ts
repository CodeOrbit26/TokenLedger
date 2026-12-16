import { Resend } from "resend";
import { brandConfig } from "@/config/brand";
import { getServerEnv } from "@/config/env";
import { logEvent } from "@/lib/logger";
import type { OptimizationReport } from "@/lib/schemas/report";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface EmailSendResult {
  sent: boolean;
  provider: "resend" | "unconfigured";
  messageId: string | null;
  errorReason?: string;
}

export async function sendReportEmail(params: {
  toEmail: string;
  report: OptimizationReport;
  consultationRequested: boolean;
}): Promise<EmailSendResult> {
  const env = getServerEnv();
  if (!env.RESEND_API_KEY) {
    logEvent("info", "email_skipped_unconfigured", {
      reportId: params.report.publicId,
    });
    return { sent: false, provider: "unconfigured", messageId: null };
  }

  const resend = new Resend(env.RESEND_API_KEY);
  const resultsUrl = `${env.NEXT_PUBLIC_APP_URL}/results/${params.report.publicId}`;
  const shareUrl = `${env.NEXT_PUBLIC_APP_URL}/report/${params.report.publicId}`;
  const currentFormatted = Math.round(
    params.report.currentMonthlyUsd,
  ).toLocaleString("en-US");
  const optimizedFormatted = Math.round(
    params.report.optimizedMonthlyUsd,
  ).toLocaleString("en-US");
  const annualSavingsFormatted = Math.round(
    params.report.annualSavingsUsd,
  ).toLocaleString("en-US");
  const monthlySavingsFormatted = Math.round(
    params.report.monthlySavingsUsd,
  ).toLocaleString("en-US");

  const lineSummaryHtml = params.report.lines
    .map(
      (line) =>
        `<li style="margin-bottom:6px;"><strong>${escapeHtml(line.lineLabel)}:</strong> ${escapeHtml(line.currentModelName)} → ${escapeHtml(line.recommendedModelName)} ($${Math.round(line.currentMonthlyUsd)} → $${Math.round(line.postOptimizationMonthlyUsd)}/mo)</li>`,
    )
    .join("");

  const nextStepsHtml =
    params.report.savingsBand === "minimal"
      ? "Your stack is already near optimal efficiency. We will notify you only if provider rate drops unlock meaningful savings."
      : params.consultationRequested
        ? `1. Review line-by-line caching and batch recommendations.<br/>2. Our ${brandConfig.ownerName} infrastructure team received your walkthrough request for an extra 20% committed-capacity discount.`
        : "1. Validate the recommended model candidates on an internal eval sample.<br/>2. Roll out prompt caching and 24h batch endpoints on eligible lines.";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0b1526; max-width: 580px; margin: 0 auto; padding: 24px;">
      <p style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #0f766e; font-weight: 600; margin: 0 0 8px;">
        ${brandConfig.appName} by ${brandConfig.ownerName}
      </p>
      <h1 style="font-size: 22px; margin: 0 0 12px;">${escapeHtml(params.report.reportTitle)}</h1>
      <p style="font-size: 15px; line-height: 1.6; color: #475569; margin: 0 0 16px;">
        Current spend: <strong>$${currentFormatted}/mo</strong> → Optimized: <strong>$${optimizedFormatted}/mo</strong><br/>
        Estimated savings: <strong>$${monthlySavingsFormatted}/mo</strong> ($${annualSavingsFormatted}/yr, ${params.report.savingsPercentage}%).
      </p>
      <ul style="font-size: 13px; line-height: 1.5; color: #334155; padding-left: 18px; margin: 0 0 20px;">
        ${lineSummaryHtml}
      </ul>
      <p style="margin: 0 0 16px;">
        <a href="${resultsUrl}" style="display: inline-block; background: #0f766e; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 18px; border-radius: 8px;">
          Open Full Interactive Report
        </a>
      </p>
      <p style="font-size: 13px; color: #475569; line-height: 1.5; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin: 0 0 16px;">
        <strong>Recommended next steps:</strong><br/>${nextStepsHtml}
      </p>
      <p style="font-size: 12px; color: #64748b; line-height: 1.5; margin: 0;">
        Shareable PII-stripped link for your team: <a href="${shareUrl}" style="color: #0f766e;">${shareUrl}</a>
      </p>
    </div>
  `;

  try {
    const response = await resend.emails.send({
      from: env.RESEND_FROM_EMAIL,
      to: params.toEmail,
      subject: `LLM Cost Report: Save $${monthlySavingsFormatted}/mo ($${annualSavingsFormatted}/yr)`,
      html,
    });

    if (response.error) {
      logEvent("warn", "resend_send_failed", {
        reportId: params.report.publicId,
        error: response.error.message,
      });
      return {
        sent: false,
        provider: "resend",
        messageId: null,
        errorReason: response.error.message,
      };
    }

    return {
      sent: true,
      provider: "resend",
      messageId: response.data?.id ?? null,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    logEvent("warn", "resend_exception", {
      reportId: params.report.publicId,
      error: msg,
    });
    return {
      sent: false,
      provider: "resend",
      messageId: null,
      errorReason: msg,
    };
  }
}
