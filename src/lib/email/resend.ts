import { Resend } from "resend";
import { brandConfig } from "@/config/brand";
import { getServerEnv } from "@/config/env";
import { logEvent } from "@/lib/logger";
import type { OptimizationReport } from "@/lib/schemas/report";

export interface EmailSendResult {
  sent: boolean;
  provider: "resend" | "unconfigured";
  messageId: string | null;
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
  const annualSavingsFormatted = Math.round(
    params.report.annualSavingsUsd,
  ).toLocaleString("en-US");
  const monthlySavingsFormatted = Math.round(
    params.report.monthlySavingsUsd,
  ).toLocaleString("en-US");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0b1526; max-width: 560px; margin: 0 auto; padding: 24px;">
      <p style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #0d9488; font-weight: 600; margin: 0 0 8px;">
        ${brandConfig.appName} by ${brandConfig.ownerName}
      </p>
      <h1 style="font-size: 22px; margin: 0 0 12px;">Your LLM Cost Optimization Report</h1>
      <p style="font-size: 15px; line-height: 1.6; color: #475569; margin: 0 0 20px;">
        Estimated core optimization savings: <strong>$${monthlySavingsFormatted}/mo</strong> ($${annualSavingsFormatted}/yr) across ${params.report.lines.length} workload line(s).
      </p>
      <p style="margin: 0 0 16px;">
        <a href="${resultsUrl}" style="display: inline-block; background: #0d9488; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 18px; border-radius: 8px;">
          Open Full Results Report
        </a>
      </p>
      <p style="font-size: 13px; color: #64748b; line-height: 1.5; margin: 0 0 12px;">
        Public shareable link (email and company name stripped): <a href="${shareUrl}" style="color: #0d9488;">${shareUrl}</a>
      </p>
      ${
        params.consultationRequested
          ? `<p style="font-size: 13px; color: #0b1526; background: #f0fdfa; border: 1px solid #99f6e4; padding: 12px; border-radius: 8px;">We noted your request for a ${brandConfig.ownerName} committed-capacity walkthrough (flat 20% discount layered on top of optimized workloads).</p>`
          : ""
      }
    </div>
  `;

  try {
    const response = await resend.emails.send({
      from: env.RESEND_FROM_EMAIL,
      to: params.toEmail,
      subject: `Your LLM Cost Report — Save $${monthlySavingsFormatted}/mo`,
      html,
    });

    if (response.error) {
      logEvent("warn", "resend_send_failed", {
        reportId: params.report.publicId,
        error: response.error.message,
      });
      return { sent: false, provider: "resend", messageId: null };
    }

    return {
      sent: true,
      provider: "resend",
      messageId: response.data?.id ?? null,
    };
  } catch (error) {
    logEvent("warn", "resend_exception", {
      reportId: params.report.publicId,
      error: error instanceof Error ? error.message : String(error),
    });
    return { sent: false, provider: "resend", messageId: null };
  }
}
