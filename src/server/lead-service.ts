import {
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
      "Please check the email and form fields.",
      parsed.error.flatten(),
    );
  }

  const input = parsed.data;
  const report = await getReportByPublicId(input.reportPublicId);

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
    emailSent: emailResult.sent,
    emailProvider: emailResult.provider,
    reportUrl: `/results/${report.publicId}`,
    publicReportUrl: `/report/${report.publicId}`,
  };
}
