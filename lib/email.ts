import { getSettings } from "@/lib/settings";
import { emailProvider, gmailConfig } from "@/lib/email-config";
export { emailProvider } from "@/lib/email-config";
export type Mail = { to: string; subject: string; text: string; html?: string; replyTo?: string };
// One place that actually sends mail: Gmail SMTP via nodemailer (see lib/email-config.ts). Errors never contain secrets.
let transport: import("nodemailer").Transporter | null = null;
async function deliver(m: Mail) {
  const cfg = gmailConfig(); if (!cfg) throw new Error(NOT_CONFIGURED);
  if (!transport) {
    const nm = (await import("nodemailer")).default;
    transport = nm.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: cfg.user, pass: cfg.pass }, connectionTimeout: 12_000, greetingTimeout: 12_000, socketTimeout: 20_000 });
  }
  try { await transport.sendMail({ from: cfg.from, to: m.to, subject: m.subject, text: m.text, html: m.html, replyTo: m.replyTo }); }
  catch (e) { transport = null; throw new Error(`Gmail: ${gmailReason(e)}`); } // rebuild the connection next time; never echo credentials
}
const NOT_CONFIGURED = "Email is not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD (see docs/EMAIL_SETUP.md).";
function gmailReason(e: unknown) {
  const x = e as { code?: string; responseCode?: number; message?: string };
  if (x.code === "EAUTH" || x.responseCode === 535) return "login was refused. Check GMAIL_USER and use a Google App Password (2-Step Verification must be on).";
  if (x.responseCode === 550 || x.responseCode === 552 || x.responseCode === 554) return "Gmail rejected the message (daily sending limit or blocked content).";
  if (x.code === "ETIMEDOUT" || x.code === "ECONNECTION" || x.code === "ESOCKET") return "could not reach smtp.gmail.com (network or firewall).";
  return (x.message ?? "send failed").replace(/\s+/g, " ").slice(0, 160);
}
// Contact-form notification to the site owner. Best-effort: failures are swallowed and message content is never logged.
export async function notifyAdmin(name: string, email: string, company: string | undefined, message: string) {
  const to = (await getSettings()).notifyEmail || process.env.ADMIN_NOTIFY_EMAIL; if (!emailProvider() || !to) return;
  const clean = (x: string) => x.replace(/[\r\n]+/g, " ").slice(0, 80);
  try { await deliver({ to, replyTo: email, subject: `New Vyoma Route contact: ${clean(name)}`, text: `From: ${clean(name)} <${email}>${company ? `\nCompany: ${clean(company)}` : ""}\n\n${message}` }); } catch { console.error("contact notification failed"); }
}
export async function sendAdminEmail(subject: string, text: string) {
  const to = (await getSettings()).notifyEmail || process.env.ADMIN_NOTIFY_EMAIL; if (!emailProvider() || !to) return false;
  try { await deliver({ to, subject, text }); return true; } catch { return false; }
}
// Transactional mail for sellers (verification / password reset / invitations). In development with nothing configured the message is
// printed to the server console so you can click the link locally. In production a missing set-up is an error, never silently dropped.
export async function sendEmail(m: { to: string; subject: string; text: string; html: string }) {
  if (!emailProvider()) {
    if (process.env.NODE_ENV !== "production") { console.log(`\n[email:dev] To: ${m.to}\nSubject: ${m.subject}\n${m.text}\n`); return; }
    throw new Error(NOT_CONFIGURED);
  }
  await deliver(m);
}
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
// Brandbook email shell: table layout + inline styles (what Gmail/Outlook actually render). Montserrat/Inter load where the client allows, Arial otherwise.
const HEAD = "font-family:Montserrat,'Segoe UI',Arial,sans-serif", BODY = "font-family:Inter,'Segoe UI',Arial,sans-serif";
export function emailLayout(heading: string, inner: string) {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  const logo = site ? `<div style="background:#ffffff;border-radius:12px;padding:6px 8px"><img src="${esc(site)}/brand/mark.png" width="40" alt="" style="display:block;border:0;height:auto"></div>` : "";
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Montserrat:wght@600;700&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:#F5F7FF"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F7FF"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #E2E5F5">
<tr><td style="background:#2A1B8D;padding:28px 32px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:12px">${logo}</td>
<td style="${HEAD};font-size:22px;font-weight:700;color:#ffffff">Vyoma<span style="color:#FF7A00">Route</span></td></tr></table>
<div style="${HEAD};font-size:11px;letter-spacing:2px;color:#FFC107;margin-top:10px;font-weight:600">SMARTER SHIPPING. SEAMLESS GROWTH.</div></td></tr>
<tr><td style="height:4px;background:#FF7A00;line-height:4px;font-size:0">&nbsp;</td></tr>
<tr><td style="padding:32px;${BODY};font-size:15px;line-height:1.6;color:#0B0F4A"><h1 style="${HEAD};font-size:24px;font-weight:700;margin:0 0 16px;color:#0B0F4A">${esc(heading)}</h1>${inner}</td></tr>
<tr><td style="padding:20px 32px;background:#F5F7FF;${BODY};font-size:12px;line-height:1.5;color:#6B7280">You received this email because of your Vyoma Route account.${site ? ` <a href="${esc(site)}" style="color:#2A1B8D">${esc(site.replace(/^https?:\/\//, ""))}</a>` : ""}</td></tr>
</table></td></tr></table></body></html>`;
}
export const actionEmail = (o: { name: string; heading: string; intro: string; button: string; url: string; note: string }) => ({
  text: `Hi ${o.name},\n\n${o.intro}\n\n${o.button}: ${o.url}\n\n${o.note}\n\nVyoma Route`,
  html: emailLayout(o.heading, `<p style="margin:0 0 12px">Hi ${esc(o.name)},</p><p style="margin:0 0 24px">${esc(o.intro)}</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#FF7A00;border-radius:12px"><a href="${esc(o.url)}" style="display:inline-block;padding:14px 26px;${HEAD};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none">${esc(o.button)}</a></td></tr></table>
<p style="margin:24px 0 0;font-size:13px;color:#6B7280">${esc(o.note)}</p><p style="margin:16px 0 0;font-size:12px;color:#6B7280">If the button does not work, paste this link into your browser:<br><a href="${esc(o.url)}" style="color:#2A1B8D;word-break:break-all">${esc(o.url)}</a></p>`),
});
