import { sendEmail } from "../backend/services/emailService.js";

export async function checkEmailReachability() {
  const res = await sendEmail({
    to: "qa_probe@agrirent.test",
    toName: "QA Probe",
    subject: "AgriRent QA Brevo Probe",
    htmlContent: "<p>Probe</p>",
  });
  console.log("[Brevo Probe Result]", {
    success: res.success,
    mock: Boolean(res.mock),
    reason: res.reason || null,
    error: res.error || null,
  });
}
