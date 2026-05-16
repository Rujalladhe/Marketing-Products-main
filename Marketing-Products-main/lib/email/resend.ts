import 'server-only';
// Outbound email. Picks the first available provider in order:
//   1. Gmail SMTP   (if GMAIL_USER + GMAIL_APP_PASSWORD set)
//   2. Resend       (if RESEND_API_KEY set)
//   3. log-only     (no real send — for dev without keys)

import { Resend } from 'resend';
import nodemailer, { type Transporter } from 'nodemailer';

let resendCached: Resend | null = null;
function getResend(): Resend | null {
  if (resendCached) return resendCached;
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  resendCached = new Resend(key);
  return resendCached;
}

let gmailCached: Transporter | null = null;
function getGmail(): Transporter | null {
  if (gmailCached) return gmailCached;
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return null;
  gmailCached = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
  return gmailCached;
}

export interface CharlieEmailArgs {
  to: string;
  subject: string;
  bodyText: string;
  /** Thread id used to build the per-thread Reply-To alias. */
  threadId?: string;
  /** Optional brand display name shown as the sender ("BrandName via Charlie"). */
  brandName?: string;
  /** Optional HTML body — if provided, used in place of plain-text body. */
  bodyHtml?: string;
}

export interface CharlieEmailResult {
  sent: boolean;
  provider: 'gmail' | 'resend' | 'log-only';
  providerMessageId: string | null;
  fromAddr: string;
  replyTo: string | null;
  error?: string;
}

/**
 * Build the per-thread Reply-To address that Resend will forward to our
 * inbound webhook. Form: `charlie+thread_<id>@<domain>` where domain is taken
 * from CHARLIE_FROM_EMAIL. The "+thread_<id>" subaddress passes through SMTP
 * routing and shows up unchanged in the inbound payload.
 */
export function threadReplyTo(threadId: string, fallbackFrom: string): string {
  const at = fallbackFrom.indexOf('@');
  if (at < 0) return fallbackFrom;
  const local = fallbackFrom.slice(0, at);
  const domain = fallbackFrom.slice(at + 1);
  return `${local}+thread_${threadId}@${domain}`;
}

export async function sendCharlieEmail(args: CharlieEmailArgs): Promise<CharlieEmailResult> {
  // Prefer Gmail SMTP when configured — works without a domain.
  const gmail = getGmail();
  if (gmail) {
    const fromAddr = process.env.GMAIL_USER!;
    // Gmail supports + sub-addressing natively. Reply lands in our inbox even
    // though we don't poll it yet (Phase 3 if needed).
    const replyTo = args.threadId ? threadReplyTo(args.threadId, fromAddr) : null;
    const fromName = args.brandName ? `${args.brandName} via Charlie` : 'Charlie';
    try {
      const info = await gmail.sendMail({
        from: `"${fromName}" <${fromAddr}>`,
        to: args.to,
        subject: args.subject,
        text: args.bodyText,
        html: args.bodyHtml,
        replyTo: replyTo ?? undefined,
      });
      return {
        sent: true,
        provider: 'gmail',
        providerMessageId: info.messageId ?? null,
        fromAddr,
        replyTo,
      };
    } catch (e) {
      console.error('[charlie] Gmail SMTP exception', e);
      return {
        sent: false,
        provider: 'gmail',
        providerMessageId: null,
        fromAddr,
        replyTo,
        error: (e as Error).message,
      };
    }
  }

  // Fallback: Resend
  const fromAddr = process.env.CHARLIE_FROM_EMAIL || 'charlie@example.com';
  const replyTo = args.threadId ? threadReplyTo(args.threadId, fromAddr) : null;

  const resend = getResend();
  if (!resend) {
    console.warn(`[charlie] No email provider configured — email NOT sent, logged only. to=${args.to}`);
    return { sent: false, provider: 'log-only', providerMessageId: null, fromAddr, replyTo };
  }

  try {
    const res = await resend.emails.send({
      from: fromAddr,
      to: args.to,
      subject: args.subject,
      text: args.bodyText,
      html: args.bodyHtml,
      replyTo: replyTo ?? undefined,
    });
    if (res.error) {
      console.error('[charlie] Resend send error', res.error);
      return {
        sent: false,
        provider: 'resend',
        providerMessageId: null,
        fromAddr,
        replyTo,
        error: res.error.message ?? 'unknown',
      };
    }
    return {
      sent: true,
      provider: 'resend',
      providerMessageId: res.data?.id ?? null,
      fromAddr,
      replyTo,
    };
  } catch (e) {
    console.error('[charlie] Resend exception', e);
    return {
      sent: false,
      provider: 'resend',
      providerMessageId: null,
      fromAddr,
      replyTo,
      error: (e as Error).message,
    };
  }
}

/**
 * Pull a thread id out of a recipient address like
 * `charlie+thread_<uuid>@yourdomain.com` (case-insensitive).
 */
export function parseThreadIdFromAddress(addr: string | undefined | null): string | null {
  if (!addr) return null;
  const m = addr.match(/\+thread_([a-f0-9-]{8,})/i);
  return m ? m[1] : null;
}
