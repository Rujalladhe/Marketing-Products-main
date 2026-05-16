import 'server-only';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { callGroq } from '@/lib/groq/client';
import { BRIEF_SYSTEM, buildBriefUserPrompt } from '@/lib/prompts/charlie';
import { sendCharlieEmail } from '@/lib/email/resend';

function adminClient() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

function formatDueDate(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Convert the LLM-produced plain-text brief body into HTML.
// Supports: **bold**, numbered section headers ("1. **Title** — ..."),
// bullet lines starting with "-" or "*", and blank-line paragraph breaks.
function briefBodyToHtml(body: string): string {
  const lines = body.split(/\r?\n/);
  const out: string[] = [];
  let listOpen = false;
  let paraBuf: string[] = [];

  const flushPara = () => {
    if (paraBuf.length === 0) return;
    const text = paraBuf.join(' ').trim();
    if (text) out.push(`<p style="margin:0 0 12px 0;">${inline(text)}</p>`);
    paraBuf = [];
  };
  const closeList = () => {
    if (listOpen) {
      out.push('</ul>');
      listOpen = false;
    }
  };
  const inline = (s: string) =>
    escapeHtml(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      flushPara();
      closeList();
      continue;
    }

    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (bullet) {
      flushPara();
      if (!listOpen) {
        out.push('<ul style="margin:0 0 14px 20px; padding:0;">');
        listOpen = true;
      }
      out.push(`<li style="margin:0 0 6px 0;">${inline(bullet[1])}</li>`);
      continue;
    }

    const section = line.match(/^(\d+)\.\s+\*\*(.+?)\*\*\s*(?:[—\-:]\s*(.*))?$/);
    if (section) {
      flushPara();
      closeList();
      const num = section[1];
      const title = section[2];
      const rest = section[3] ?? '';
      out.push(
        `<h3 style="margin:20px 0 8px 0; font-size:15px; color:#0f172a; border-bottom:1px solid #e2e8f0; padding-bottom:4px;">${escapeHtml(
          num,
        )}. ${escapeHtml(title)}</h3>`,
      );
      if (rest) out.push(`<p style="margin:0 0 12px 0;">${inline(rest)}</p>`);
      continue;
    }

    paraBuf.push(line);
  }
  flushPara();
  closeList();
  return out.join('\n');
}

function buildBriefHtml(args: {
  brand: string;
  creatorHandle: string;
  agreedRateUsd: number | null;
  campaignType: 'PAID' | 'GIFTING';
  contentDueDate: string;
  postingWindow: string;
  bodyHtml: string;
  uploadUrl: string;
}): string {
  const dealValue =
    args.campaignType === 'GIFTING' || args.agreedRateUsd == null
      ? 'Free product exchange'
      : `$${args.agreedRateUsd.toLocaleString('en-US')} USD`;

  const row = (label: string, value: string) => `
    <tr>
      <td style="padding:8px 12px; background:#f8fafc; border:1px solid #e2e8f0; font-weight:600; color:#475569; width:160px;">${escapeHtml(label)}</td>
      <td style="padding:8px 12px; border:1px solid #e2e8f0; color:#0f172a;">${escapeHtml(value)}</td>
    </tr>`;

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${escapeHtml(`Brief — ${args.brand} × @${args.creatorHandle}`)}</title></head>
<body style="margin:0; padding:0; background:#f1f5f9; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif; color:#0f172a;">
  <div style="max-width:640px; margin:24px auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
    <div style="padding:24px 28px; background:linear-gradient(135deg,#0f172a,#1e293b); color:#ffffff;">
      <div style="font-size:11px; letter-spacing:1.5px; text-transform:uppercase; opacity:0.7;">Creator Brief</div>
      <div style="font-size:22px; font-weight:700; margin-top:4px;">${escapeHtml(args.brand)} × @${escapeHtml(args.creatorHandle)}</div>
    </div>
    <div style="padding:24px 28px; font-size:14px; line-height:1.6;">
      <table cellspacing="0" cellpadding="0" style="width:100%; border-collapse:collapse; font-size:13px; margin-bottom:20px;">
        ${row('Deal', dealValue)}
        ${row('Campaign Type', args.campaignType)}
        ${row('Content Due', args.contentDueDate)}
        ${row('Posting Window', args.postingWindow)}
      </table>
      ${args.bodyHtml}
      <div style="margin-top:24px; padding:20px; background:linear-gradient(135deg,#eef2ff,#f5f3ff); border:1px solid #c7d2fe; border-radius:10px; text-align:center;">
        <div style="font-size:11px; letter-spacing:1.5px; text-transform:uppercase; color:#5E6AD2; font-weight:700; margin-bottom:6px;">Submit Your Content</div>
        <div style="font-size:14px; color:#475569; margin-bottom:14px;">
          When your draft is ready, upload it here. Our AI reviews it instantly and tells you exactly what (if anything) to change.
        </div>
        <a href="${escapeHtml(args.uploadUrl)}"
           style="display:inline-block; padding:12px 24px; background:#5E6AD2; color:#ffffff; font-weight:700; font-size:14px; text-decoration:none; border-radius:8px;">
          Upload your content →
        </a>
        <div style="font-size:11px; color:#94a3b8; margin-top:10px; word-break:break-all;">
          ${escapeHtml(args.uploadUrl)}
        </div>
      </div>
    </div>
    <div style="padding:14px 28px; background:#f8fafc; border-top:1px solid #e2e8f0; font-size:12px; color:#64748b;">
      Use the upload link above when your draft is ready — or just reply to this email. — Charlie, outreach @ ${escapeHtml(args.brand)}
    </div>
  </div>
</body>
</html>`;
}

/**
 * Send the structured creator brief for one deal, idempotently.
 * - Skips if briefed_at is already set.
 * - Skips if the creator has no email.
 * - On success: writes brief_doc, stamps briefed_at, moves status -> BRIEFED.
 *
 * This runs "fire and forget" from upstream callers — they should not await it
 * on a user-blocking path. We swallow errors so a brief failure never blocks
 * the upstream status change.
 */
export async function sendBriefForDeal(dealId: string): Promise<void> {
  try {
    const supabase = adminClient();

    const { data: deal, error } = await supabase
      .from('creator_deals')
      .select(`
        id, status, agreed_rate_usd, content_due_at, briefed_at, portal_token,
        influencers(handle, contact_info, notes),
        campaigns(name, type, products(name, description, usps(usp_text)))
      `)
      .eq('id', dealId)
      .single();
    if (error || !deal) {
      console.warn(`[brief] deal not found ${dealId}`, error?.message);
      return;
    }

    if (deal.briefed_at) {
      console.log(`[brief] @${(deal as any).influencers?.handle} — already briefed, skipping`);
      return;
    }

    const inf: any = (deal as any).influencers;
    const campaign: any = (deal as any).campaigns;
    const product: any = campaign?.products;
    if (!inf?.contact_info) {
      console.warn(`[brief] @${inf?.handle ?? '?'} — no email on file, can't send brief`);
      return;
    }

    const brand = product?.name || campaign?.name || 'the brand';
    const dueAt = deal.content_due_at ? new Date(deal.content_due_at) : new Date(Date.now() + 14 * 86400_000);
    const postingStart = new Date(dueAt.getTime() + 1 * 86400_000);
    const postingEnd = new Date(dueAt.getTime() + 7 * 86400_000);
    const postingWindow = `${formatDueDate(postingStart)} to ${formatDueDate(postingEnd)}`;
    const dueDateStr = formatDueDate(dueAt);

    const usps: string[] = (product?.usps ?? []).map((u: { usp_text: string }) => u.usp_text);

    const raw = await callGroq(
      BRIEF_SYSTEM,
      buildBriefUserPrompt({
        brand,
        productName: product?.name ?? brand,
        productDescription: product?.description ?? null,
        usps,
        campaignType: campaign?.type ?? 'PAID',
        agreedRateUsd: deal.agreed_rate_usd ?? null,
        creatorHandle: inf.handle,
        creatorBio: inf.notes ?? null,
        contentDueDate: dueDateStr,
        postingWindow,
      }),
      { parseJson: true, temperature: 0.5, maxTokens: 1500 }
    );

    let subject = `Your brief — ${brand} × @${inf.handle}`;
    let body = '';
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed.subject === 'string') subject = parsed.subject;
      if (typeof parsed.body === 'string') body = parsed.body;
    } catch {
      console.error(`[brief] JSON parse failed for @${inf.handle}`, raw);
    }
    if (!body) {
      console.warn(`[brief] empty body for @${inf.handle}, aborting`);
      return;
    }

    // Find or create the most recent thread so the brief is part of the conversation.
    let { data: thread } = await supabase
      .from('email_threads')
      .select('*')
      .eq('creator_deal_id', deal.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!thread) {
      const { data: created } = await supabase
        .from('email_threads')
        .insert({ creator_deal_id: deal.id, subject, status: 'OPEN' })
        .select('*')
        .single();
      thread = created;
    }
    if (!thread) {
      console.error(`[brief] could not create thread for @${inf.handle}`);
      return;
    }

    const appUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const uploadUrl = `${appUrl.replace(/\/+$/, '')}/submit/${deal.portal_token}`;

    const bodyWithLink = `${body}\n\n— Upload your content here when it's ready: ${uploadUrl}`;

    const bodyHtml = buildBriefHtml({
      brand,
      creatorHandle: inf.handle,
      agreedRateUsd: deal.agreed_rate_usd ?? null,
      campaignType: campaign?.type ?? 'PAID',
      contentDueDate: dueDateStr,
      postingWindow,
      bodyHtml: briefBodyToHtml(body),
      uploadUrl,
    });

    const result = await sendCharlieEmail({
      to: inf.contact_info,
      subject,
      bodyText: bodyWithLink,
      bodyHtml,
      threadId: thread.id,
      brandName: brand,
    });

    const sentAt = new Date().toISOString();
    await supabase.from('email_messages').insert({
      thread_id: thread.id,
      direction: 'OUT',
      from_addr: result.fromAddr,
      to_addr: inf.contact_info,
      subject,
      body_text: bodyWithLink,
      body_html: bodyHtml,
      sent_at: sentAt,
      provider: result.provider,
      provider_message_id: result.providerMessageId,
      channel: 'email',
    });

    await supabase.from('email_threads').update({
      last_message_at: sentAt,
      last_message_direction: 'OUT',
    }).eq('id', thread.id);

    await supabase.from('creator_deals').update({
      status: 'BRIEFED',
      briefed_at: sentAt,
      content_due_at: deal.content_due_at ?? dueAt.toISOString(),
      brief_doc: { subject, body, body_html: bodyHtml, generated_at: sentAt },
    }).eq('id', deal.id);

    console.log(`[brief] sent brief to @${inf.handle} (${result.provider}) — deal moved to BRIEFED`);
  } catch (e) {
    console.error('[brief] unexpected error', e);
    // Swallow — never throw from a fire-and-forget background task.
  }
}
