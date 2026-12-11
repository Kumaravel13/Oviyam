import { Resend } from "resend";
import { env } from "../env";
import { EmailMessage } from "../models/Support";

export interface MailInput {
  to: string;
  subject: string;
  title: string;
  lines: string[];
  cta?: { label: string; href: string };
}

export function renderEmail(input: MailInput): string {
  const paragraphs = input.lines
    .map(
      (line) =>
        `<p style="margin:0 0 14px;font:15px/1.65 'Manrope',Segoe UI,sans-serif;color:#48524B">${line}</p>`,
    )
    .join("");
  const cta = input.cta
    ? `<a href="${input.cta.href}" style="display:inline-block;margin-top:10px;padding:12px 20px;border-radius:999px;background:#1F4A3D;color:#FFFFFF;font:600 14px 'Manrope',Segoe UI,sans-serif;text-decoration:none">${input.cta.label}</a>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#F6F6F3;padding:32px">
  <table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E3E3DD;border-radius:22px;overflow:hidden">
    <tr><td style="padding:28px 32px 8px">
      <div style="font:600 11px 'Manrope',sans-serif;letter-spacing:.16em;color:#8A4A30">OVIYAM</div>
      <h1 style="margin:10px 0 18px;font:600 26px/1.2 Georgia,serif;color:#1F4A3D">${input.title}</h1>
      ${paragraphs}${cta}
    </td></tr>
    <tr><td style="padding:20px 32px 28px;border-top:1px solid #E3E3DD">
      <p style="margin:0;font:12px/1.6 'Manrope',sans-serif;color:#616B64">Book the shoot. Treasure the album.<br/>Oviyam, Salem, Tamil Nadu</p>
    </td></tr>
  </table></body></html>`;
}

export async function sendMail(input: MailInput): Promise<void> {
  const html = renderEmail(input);
  const record = await EmailMessage.create({
    to: input.to,
    subject: input.subject,
    html,
    status: "queued",
    driver: env.MAIL_DRIVER,
  });

  if (env.MAIL_DRIVER === "resend" && env.RESEND_API_KEY) {
    try {
      const resend = new Resend(env.RESEND_API_KEY);
      const { error } = await resend.emails.send({
        from: env.MAIL_FROM,
        to: input.to,
        subject: input.subject,
        html,
      });
      if (error) throw new Error(error.message);
      await EmailMessage.updateOne({ _id: record._id }, { $set: { status: "sent" } });
    } catch (error) {
      await EmailMessage.updateOne(
        { _id: record._id },
        { $set: { status: "failed", error: (error as Error).message } },
      );
      if (!env.isTest) console.warn(`[mail] delivery failed for ${input.to}:`, (error as Error).message);
    }
    return;
  }

  if (!env.isTest) {
    console.log(`[mail:console] → ${input.to} · ${input.subject}`);
  }
  await EmailMessage.updateOne({ _id: record._id }, { $set: { status: "sent" } });
}
