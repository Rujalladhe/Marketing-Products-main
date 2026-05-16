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

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

function formatMoney(n: number): string {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function makeInvoiceNumber(dealId: string): string {
  const d = new Date();
  const yyyymm = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const tail = dealId.replace(/-/g, '').slice(0, 6).toUpperCase();
  return `INV-${yyyymm}-${tail}`;
}

interface LineItem {
  description: string;
  qty: number;
  unitPrice: number;
}

function splitLineItems(agreedRateUsd: number): LineItem[] {
  // Default deliverable mix: 1 Instagram Reel + 3 Instagram Stories.
  // Allocate ~70% to the reel, ~30% split across stories — close to industry split.
  const reel = Math.round(agreedRateUsd * 0.7);
  const storyTotal = agreedRateUsd - reel;
  const storyUnit = Math.round(storyTotal / 3);
  // Absorb rounding drift into the first story so the line items sum to the agreed rate.
  const firstStory = storyTotal - storyUnit * 2;
  return [
    { description: 'Instagram Reel — sponsored content', qty: 1, unitPrice: reel },
    { description: 'Instagram Story (first)', qty: 1, unitPrice: firstStory },
    { description: 'Instagram Story (additional)', qty: 2, unitPrice: storyUnit },
  ];
}

function buildInvoiceHtml(args: {
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  brand: string;
  creatorHandle: string;
  creatorEmail: string;
  lineItems: LineItem[];
  total: number;
}): string {
  const lineRows = args.lineItems
    .map(
      (li) => `
      <tr>
        <td style="padding:10px 12px; border-bottom:1px solid #e2e8f0; color:#0f172a;">${escapeHtml(li.description)}</td>
        <td style="padding:10px 12px; border-bottom:1px solid #e2e8f0; color:#475569; text-align:center;">${li.qty}</td>
        <td style="padding:10px 12px; border-bottom:1px solid #e2e8f0; color:#475569; text-align:right;">${escapeHtml(formatMoney(li.unitPrice))}</td>
        <td style="padding:10px 12px; border-bottom:1px solid #e2e8f0; color:#0f172a; text-align:right; font-weight:600;">${escapeHtml(formatMoney(li.qty * li.unitPrice))}</td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${escapeHtml(`Invoice ${args.invoiceNumber}`)}</title></head>
<body style="margin:0; padding:0; background:#f1f5f9; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif; color:#0f172a;">
  <div style="max-width:680px; margin:24px auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
    <div style="padding:28px 32px; display:flex; justify-content:space-between; align-items:flex-start; border-bottom:1px solid #e2e8f0;">
      <div>
        <div style="font-size:11px; letter-spacing:2px; text-transform:uppercase; color:#64748b;">Invoice</div>
        <div style="font-size:26px; font-weight:700; margin-top:6px; color:#0f172a;">${escapeHtml(args.brand)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:12px; color:#64748b;">Invoice No.</div>
        <div style="font-size:16px; font-weight:600; color:#0f172a; margin-top:2px;">${escapeHtml(args.invoiceNumber)}</div>
        <div style="font-size:12px; color:#64748b; margin-top:10px;">Issued</div>
        <div style="font-size:13px; color:#0f172a;">${escapeHtml(args.issueDate)}</div>
        <div style="font-size:12px; color:#64748b; margin-top:6px;">Due</div>
        <div style="font-size:13px; color:#0f172a;">${escapeHtml(args.dueDate)}</div>
      </div>
    </div>

    <div style="padding:20px 32px; display:flex; gap:32px; border-bottom:1px solid #e2e8f0; background:#f8fafc;">
      <div style="flex:1;">
        <div style="font-size:11px; letter-spacing:1.5px; text-transform:uppercase; color:#64748b;">From</div>
        <div style="font-size:14px; font-weight:600; margin-top:6px; color:#0f172a;">${escapeHtml(args.brand)}</div>
        <div style="font-size:12px; color:#64748b; margin-top:2px;">Creator Partnerships</div>
        <div style="font-size:12px; color:#64748b;">Issued via Charlie (AI Outreach)</div>
      </div>
      <div style="flex:1;">
        <div style="font-size:11px; letter-spacing:1.5px; text-transform:uppercase; color:#64748b;">Billed To</div>
        <div style="font-size:14px; font-weight:600; margin-top:6px; color:#0f172a;">@${escapeHtml(args.creatorHandle)}</div>
        <div style="font-size:12px; color:#64748b; margin-top:2px;">${escapeHtml(args.creatorEmail)}</div>
      </div>
    </div>

    <div style="padding:24px 32px;">
      <table cellspacing="0" cellpadding="0" style="width:100%; border-collapse:collapse; font-size:13px;">
        <thead>
          <tr style="background:#0f172a; color:#ffffff;">
            <th style="padding:10px 12px; text-align:left; font-weight:600;">Description</th>
            <th style="padding:10px 12px; text-align:center; font-weight:600; width:60px;">Qty</th>
            <th style="padding:10px 12px; text-align:right; font-weight:600; width:110px;">Unit</th>
            <th style="padding:10px 12px; text-align:right; font-weight:600; width:110px;">Amount</th>
          </tr>
        </thead>
        <tbody>${lineRows}</tbody>
        <tfoot>
          <tr>
            <td colspan="3" style="padding:14px 12px; text-align:right; color:#475569;">Subtotal</td>
            <td style="padding:14px 12px; text-align:right; color:#0f172a;">${escapeHtml(formatMoney(args.total))}</td>
          </tr>
          <tr>
            <td colspan="3" style="padding:6px 12px; text-align:right; color:#475569;">Tax</td>
            <td style="padding:6px 12px; text-align:right; color:#64748b;">$0.00</td>
          </tr>
          <tr>
            <td colspan="3" style="padding:14px 12px; text-align:right; font-size:14px; font-weight:700; color:#0f172a; border-top:2px solid #0f172a;">Total Due</td>
            <td style="padding:14px 12px; text-align:right; font-size:18px; font-weight:700; color:#0f172a; border-top:2px solid #0f172a;">${escapeHtml(formatMoney(args.total))}</td>
          </tr>
        </tfoot>
      </table>
    </div>

    <div style="padding:18px 32px; background:#f8fafc; border-top:1px solid #e2e8f0;">
      <div style="font-size:11px; letter-spacing:1.5px; text-transform:uppercase; color:#64748b; margin-bottom:6px;">Payment Terms</div>
      <div style="font-size:13px; line-height:1.6; color:#334155;">
        Your content was approved — nice work. Payment is released within 7 business days. Reply to this email with your preferred payout method (PayPal email or bank details) and we'll process accordingly.
      </div>
    </div>

    <div style="padding:14px 32px; background:#ffffff; border-top:1px solid #e2e8f0; font-size:11px; color:#94a3b8; text-align:center;">
      This invoice is issued by ${escapeHtml(args.brand)} via Charlie. Keep it for your records.
    </div>
  </div>
</body>
</html>`;
}

function buildInvoiceText(args: {
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  brand: string;
  creatorHandle: string;
  lineItems: LineItem[];
  total: number;
}): string {
  const lines = [
    `INVOICE ${args.invoiceNumber}`,
    `From: ${args.brand}`,
    `Billed to: @${args.creatorHandle}`,
    `Issued: ${args.issueDate}`,
    `Due: ${args.dueDate}`,
    '',
    'Line items:',
    ...args.lineItems.map(
      (li) =>
        `  - ${li.description} × ${li.qty} @ ${formatMoney(li.unitPrice)} = ${formatMoney(li.qty * li.unitPrice)}`,
    ),
    '',
    `Total Due: ${formatMoney(args.total)}`,
    '',
    "Your content was approved — nice work. Payment is released within 7 business days. Reply with your preferred payout method (PayPal email or bank details) and we'll process payment.",
    '',
    `— Charlie, outreach @ ${args.brand}`,
  ];
  return lines.join('\n');
}

/**
 * Send the invoice email for one deal, idempotently. Paid campaigns only.
 * - Skips if invoiced_at is already set.
 * - Skips if the creator has no email.
 * - Skips for GIFTING / zero-rate deals.
 * - On success: writes invoice_doc + invoice_number, stamps invoiced_at.
 *
 * Fire and forget — never throws.
 */
export async function sendInvoiceForDeal(dealId: string): Promise<void> {
  try {
    const supabase = adminClient();

    const { data: deal, error } = await supabase
      .from('creator_deals')
      .select(`
        id, status, agreed_rate_usd, content_due_at, invoiced_at,
        influencers(handle, contact_info),
        campaigns(name, type, products(name))
      `)
      .eq('id', dealId)
      .single();
    if (error || !deal) {
      console.warn(`[invoice] deal not found ${dealId}`, error?.message);
      return;
    }

    if (deal.invoiced_at) {
      console.log(`[invoice] deal ${dealId} — already invoiced, skipping`);
      return;
    }

    const inf: any = (deal as any).influencers;
    const campaign: any = (deal as any).campaigns;
    const product: any = campaign?.products;
    if (!inf?.contact_info) {
      console.warn(`[invoice] @${inf?.handle ?? '?'} — no email on file`);
      return;
    }

    const campaignType: 'PAID' | 'GIFTING' = campaign?.type ?? 'PAID';
    const rate = deal.agreed_rate_usd ?? 0;
    if (campaignType === 'GIFTING' || rate <= 0) {
      console.log(`[invoice] deal ${dealId} — non-paid (${campaignType}, rate=${rate}), skipping`);
      return;
    }

    const brand = product?.name || campaign?.name || 'the brand';
    const issue = new Date();
    const due = deal.content_due_at
      ? new Date(new Date(deal.content_due_at).getTime() + 7 * 86400_000)
      : new Date(issue.getTime() + 30 * 86400_000);

    const invoiceNumber = makeInvoiceNumber(deal.id);
    const lineItems = splitLineItems(rate);
    const subject = `Invoice ${invoiceNumber} — ${brand} × @${inf.handle}`;

    const html = buildInvoiceHtml({
      invoiceNumber,
      issueDate: formatDate(issue),
      dueDate: formatDate(due),
      brand,
      creatorHandle: inf.handle,
      creatorEmail: inf.contact_info,
      lineItems,
      total: rate,
    });
    const text = buildInvoiceText({
      invoiceNumber,
      issueDate: formatDate(issue),
      dueDate: formatDate(due),
      brand,
      creatorHandle: inf.handle,
      lineItems,
      total: rate,
    });

    // Reuse the most recent thread for this deal so the invoice sits in the same conversation.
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
      console.error(`[invoice] could not create thread for @${inf.handle}`);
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
      invoiced_at: sentAt,
      invoice_number: invoiceNumber,
      invoice_doc: {
        invoice_number: invoiceNumber,
        issue_date: issue.toISOString(),
        due_date: due.toISOString(),
        total_usd: rate,
        line_items: lineItems,
        subject,
        body_text: text,
        body_html: html,
        generated_at: sentAt,
      },
    }).eq('id', deal.id);

    console.log(`[invoice] sent ${invoiceNumber} to @${inf.handle} (${result.provider}) — ${formatMoney(rate)}`);
  } catch (e) {
    console.error('[invoice] unexpected error', e);
  }
}
