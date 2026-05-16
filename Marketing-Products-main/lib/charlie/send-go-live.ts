import 'server-only';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { sendCharlieEmail } from '@/lib/email/resend';

function adminClient() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildGoLiveHtml(args: {
  brand: string;
  creatorHandle: string;
  campaignType: 'PAID' | 'GIFTING';
  discountCode: string | null;
  utmLink: string | null;
  portalUrl: string;
}): string {
  const isPaid = args.campaignType === 'PAID';
  const incentivesRow = (label: string, value: string) => `
    <tr>
      <td style="padding:8px 12px; background:#f8fafc; border:1px solid #e2e8f0; font-weight:600; color:#475569; width:160px;">${escapeHtml(label)}</td>
      <td style="padding:8px 12px; border:1px solid #e2e8f0; color:#0f172a; word-break:break-all;">${escapeHtml(value)}</td>
    </tr>`;

  const incentivesTable =
    args.discountCode || args.utmLink
      ? `<table cellspacing="0" cellpadding="0" style="width:100%; border-collapse:collapse; font-size:13px; margin:18px 0;">
          ${args.discountCode ? incentivesRow('Discount Code', args.discountCode) : ''}
          ${args.utmLink ? incentivesRow('Tracking Link', args.utmLink) : ''}
        </table>`
      : '';

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${escapeHtml(`You're approved — time to go live`)}</title></head>
<body style="margin:0; padding:0; background:#f1f5f9; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif; color:#0f172a;">
  <div style="max-width:640px; margin:24px auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
    <div style="padding:24px 28px; background:linear-gradient(135deg,#059669,#047857); color:#ffffff;">
      <div style="font-size:11px; letter-spacing:1.5px; text-transform:uppercase; opacity:0.85;">Content Approved</div>
      <div style="font-size:22px; font-weight:700; margin-top:4px;">Time to go live 🎉</div>
    </div>
    <div style="padding:24px 28px; font-size:14px; line-height:1.7; color:#0f172a;">
      <p style="margin:0 0 14px 0;">Hey @${escapeHtml(args.creatorHandle)},</p>
      <p style="margin:0 0 14px 0;">
        Great news — our AI reviewed your draft and <strong>everything looks good</strong>. You're cleared to publish.
      </p>
      <p style="margin:0 0 14px 0;">
        <strong>Please post the approved content to Instagram now.</strong> Once it's live on your feed/stories, reply to this email or hit the button below to confirm.
      </p>

      ${incentivesTable}

      ${
        isPaid
          ? `<div style="margin:18px 0; padding:14px 16px; background:#dcfce7; border:1px solid #86efac; border-radius:8px; font-size:13px; color:#166534;">
              <strong>Payment:</strong> Your invoice / payment slip has been sent in a separate email — check your inbox. Funds release within 7 business days.
            </div>`
          : `<div style="margin:18px 0; padding:14px 16px; background:#dbeafe; border:1px solid #93c5fd; border-radius:8px; font-size:13px; color:#1e3a8a;">
              This is a gifting collaboration — no invoice will be issued. Thanks for sharing your honest take with your audience.
            </div>`
      }

      <div style="margin-top:24px; text-align:center;">
        <a href="${escapeHtml(args.portalUrl)}"
           style="display:inline-block; padding:12px 24px; background:#059669; color:#ffffff; font-weight:700; font-size:14px; text-decoration:none; border-radius:8px;">
          I've posted it — confirm live →
        </a>
        <div style="font-size:11px; color:#94a3b8; margin-top:10px; word-break:break-all;">
          ${escapeHtml(args.portalUrl)}
        </div>
      </div>
    </div>
    <div style="padding:14px 28px; background:#f8fafc; border-top:1px solid #e2e8f0; font-size:12px; color:#64748b;">
      Reply with the post link if you'd like a quicker confirmation. — Charlie, outreach @ ${escapeHtml(args.brand)}
    </div>
  </div>
</body>
</html>`;
}

function buildGoLiveText(args: {
  brand: string;
  creatorHandle: string;
  campaignType: 'PAID' | 'GIFTING';
  discountCode: string | null;
  utmLink: string | null;
  portalUrl: string;
}): string {
  const lines = [
    `Hey @${args.creatorHandle},`,
    '',
    `Great news — our AI reviewed your draft and everything looks good. You're cleared to publish.`,
    '',
    `Please post the approved content to Instagram now. Once it's live, reply to this email or open: ${args.portalUrl}`,
  ];
  if (args.discountCode) lines.push('', `Your discount code: ${args.discountCode}`);
  if (args.utmLink) lines.push(`Tracking link: ${args.utmLink}`);
  lines.push('');
  if (args.campaignType === 'PAID') {
    lines.push(`Payment: your invoice / payment slip is on its way in a separate email. Funds release within 7 business days.`);
  } else {
    lines.push(`This is a gifting collaboration — no invoice will be issued. Thanks for sharing your honest take.`);
  }
  lines.push('', `— Charlie, outreach @ ${args.brand}`);
  return lines.join('\n');
}

/**
 * Send the "your content is approved, please publish it" email.
 * - Idempotent via go_live_sent_at.
 * - Skips if no creator email.
 *
 * The invoice/payment slip is intentionally NOT sent here. That fires only when
 * the deal moves to LIVE.
 */
export async function sendGoLiveForDeal(dealId: string): Promise<void> {
  try {
    const supabase = adminClient();

    const { data: deal, error } = await supabase
      .from('creator_deals')
      .select(`
        id, status, go_live_sent_at, portal_token, discount_code, utm_link,
        influencers(handle, contact_info),
        campaigns(name, type, products(name))
      `)
      .eq('id', dealId)
      .single();
    if (error || !deal) {
      console.warn(`[go-live] deal not found ${dealId}`, error?.message);
      return;
    }

    if (deal.go_live_sent_at) {
      console.log(`[go-live] deal ${dealId} — already sent, skipping`);
      return;
    }

    const inf = (deal as unknown as { influencers: { handle: string; contact_info: string | null } | null }).influencers;
    const campaign = (deal as unknown as { campaigns: { name: string; type: 'PAID' | 'GIFTING'; products: { name: string } | null } | null }).campaigns;
    const product = campaign?.products ?? null;

    if (!inf?.contact_info) {
      console.warn(`[go-live] @${inf?.handle ?? '?'} — no email on file`);
      return;
    }

    const brand = product?.name || campaign?.name || 'the brand';
    const appUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const portalUrl = `${appUrl.replace(/\/+$/, '')}/submit/${deal.portal_token}`;
    const campaignType: 'PAID' | 'GIFTING' = campaign?.type ?? 'PAID';

    const subject = `You're approved — please publish — ${brand} × @${inf.handle}`;
    const html = buildGoLiveHtml({
      brand,
      creatorHandle: inf.handle,
      campaignType,
      discountCode: deal.discount_code ?? null,
      utmLink: deal.utm_link ?? null,
      portalUrl,
    });
    const text = buildGoLiveText({
      brand,
      creatorHandle: inf.handle,
      campaignType,
      discountCode: deal.discount_code ?? null,
      utmLink: deal.utm_link ?? null,
      portalUrl,
    });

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
      console.error(`[go-live] could not create thread for @${inf.handle}`);
      return;
    }

    const result = await sendCharlieEmail({
      to: inf.contact_info,
      subject,
      bodyText: text,
      bodyHtml: html,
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
      body_text: text,
      body_html: html,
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
      go_live_sent_at: sentAt,
    }).eq('id', deal.id);

    console.log(`[go-live] sent to @${inf.handle} (${result.provider})`);
  } catch (e) {
    console.error('[go-live] unexpected error', e);
  }
}
