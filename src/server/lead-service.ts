import {
  findExistingLeadForReport,
  getReportByPublicId,
  persistLeadRecord,
} from "@/lib/db/report-repository";
import { sendReportEmail } from "@/lib/email/resend";
import { ValidationError } from "@/lib/errors";
import { LeadCaptureSchema } from "@/lib/schemas/lead";

export async function captureLeadAndSendReport(
  rawInput: unknown,
  ipHash: string,
) {
  const parsed = LeadCaptureSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message ?? "Please check the email and form fields.",
      parsed.error.flatten(),
    );
  }

  const input = parsed.data;
  const report = await getReportByPublicId(input.reportPublicId);

  const duplicate = await findExistingLeadForReport(
    input.reportPublicId,
    input.email,
  );
  if (duplicate) {
    return {
      leadId: duplicate.leadId,
      alreadySaved: true,
      emailSent: false,
      emailProvider: "duplicate_suppressed" as const,
      reportUrl: `/results/${report.publicId}`,
      publicReportUrl: `/report/${report.publicId}`,
    };
  }

  const emailResult = await sendReportEmail({
    toEmail: input.email,
    report,
    consultationRequested: input.consultationRequested,
  });

  const { leadId } = await persistLeadRecord({
    input,
    resendMessageId: emailResult.messageId,
    ipHash,
  });

  return {
    leadId,
    alreadySaved: false,
    emailSent: emailResult.sent,
    emailProvider: emailResult.provider,
    emailErrorReason: emailResult.errorReason,
    reportUrl: `/results/${report.publicId}`,
    publicReportUrl: `/report/${report.publicId}`,
  };
}
