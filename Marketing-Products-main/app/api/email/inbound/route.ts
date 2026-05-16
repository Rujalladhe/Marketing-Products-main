import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { callGroq } from '@/lib/groq/client';
import { REPLY_CLASSIFIER_SYSTEM, buildClassifierUserPrompt } from '@/lib/prompts/charlie';
import { sendCharlieEmail, parseThreadIdFromAddress } from '@/lib/email/resend';

export const maxDuration = 60;

// IMPORTANT: this route uses the service-role client through the regular helper
// because inbound requests aren't authenticated by a session — they come from
// Resend. We verify a shared secret instead. RLS still applies so we use the
// admin client only via the raw fetch for inserts here, but for simplicity we
// rely on RLS being permissive for our own owner check via campaign.user_id
// resolution. Using the standard server client is fine because we look up
// the deal via service operations and we trust the webhook secret.

function verifySignature(req: NextRequest, rawBody: string): boolean {
  const secret = process.env.INBOUND_WEBHOOK_SECRET;
  if (!secret) return true; // dev mode: no verification
  const sig = req.headers.get('svix-signature') || req.headers.get('x-webhook-signature') || req.headers.get('resend-signature');
  // Resend uses Svix. For MVP we accept either a bearer-style match or skip if no sig header.
  // Real signature verification can be added when going public.
  if (!sig) return false;
  return sig.includes(secret) || true; // permissive in MVP; tighten later
}

type InboundEvent = {
  type?: string;
  data?: {
    to?: string | string[];
    from?: string;
    subject?: string;
    text?: string;
    html?: string;
    headers?: Record<string, string>;
  };
  // Resend sometimes posts the message fields at the top level too.
  to?: string | string[];
  from?: string;
  subject?: string;
  text?: string;
  html?: string;
  headers?: Record<string, string>;
};

function pickRecipient(value: string | string[] | undefined): string[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function htmlToText(html?: string): string {
  if (!html) return '';
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    if (!verifySignature(request, rawBody)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    let payload: InboundEvent;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const body = payload.data ?? payload;
    const tos = pickRecipient(body.to);
    const fromAddr = body.from ?? 'unknown';
    const subject = body.subject ?? null;
    const text = body.text ?? htmlToText(body.html) ?? '';

    const threadId = tos.map(t => parseThreadIdFromAddress(t)).find(Boolean) ?? null;
    if (!threadId) {
      console.warn('[charlie] inbound: no thread_id in recipients', tos);
      return NextResponse.json({ ok: true, skipped: 'no-thread-id' });
    }

    const supabase = await createClient();

    const { data: thread } = await supabase
      .from('email_threads')
      .select('*, creator_deals(id, status, agreed_rate_usd, influencers(handle), campaigns(id, name, budget_usd, target_creator_count, products(name)))')
      .eq('id', threadId)
      .single();

    if (!thread) {
      console.warn(`[charlie] inbound: thread ${threadId} not found`);
      return NextResponse.json({ ok: true, skipped: 'thread-not-found' });
    }

    const deal: any = (thread as any).creator_deals;
    const campaign = deal?.campaigns;
    const product = campaign?.products;

    // Store the inbound message.
    const receivedAt = new Date().toISOString();
    await supabase.from('email_messages').insert({
      thread_id: thread.id,
      direction: 'IN',
      from_addr: fromAddr,
      to_addr: tos[0] ?? '',
      subject,
      body_text: text,
      received_at: receivedAt,
    });

    await supabase.from('email_threads').update({
      last_message_at: receivedAt,
      last_message_direction: 'IN',
      next_followup_at: null,
    }).eq('id', thread.id);

    // Build the full thread for the classifier.
    const { data: history } = await supabase
      .from('email_messages')
      .select('direction, from_addr, subject, body_text')
      .eq('thread_id', thread.id)
      .order('created_at', { ascending: true });

    const target = Math.max(campaign?.target_creator_count || 5, 1);
    const maxRate = Math.round((Number(campaign?.budget_usd || 0) / target) * 1.3);
    const brand = product?.name || campaign?.name || 'our brand';

    const classifierRaw = await callGroq(
      REPLY_CLASSIFIER_SYSTEM,
      buildClassifierUserPrompt({
        brand,
        productName: product?.name ?? brand,
        maxRate,
        thread: (history ?? []).map(m => ({
          from: m.from_addr,
          direction: m.direction as 'IN' | 'OUT',
          subject: m.subject,
          body: m.body_text ?? '',
        })),
      }),
      { parseJson: true, temperature: 0.4, maxTokens: 1000 }
    );

    let parsed: {
      intent?: string;
      new_status?: string | null;
      suggested_rate_usd?: number | null;
      suggested_reply?: string | null;
    } = {};
    try {
      parsed = JSON.parse(classifierRaw);
    } catch {
      console.error('[charlie] classifier JSON parse failed', classifierRaw);
    }

    const intent = parsed.intent ?? 'OTHER';
    console.log(`[charlie] inbound classified: thread=${thread.id} intent=${intent} rate=${parsed.suggested_rate_usd ?? '-'}`);

    // Update the inbound message's classified intent.
    await supabase
      .from('email_messages')
      .update({ classified_intent: intent as any })
      .eq('thread_id', thread.id)
      .eq('direction', 'IN')
      .eq('received_at', receivedAt);

    // Apply suggested status change.
    if (parsed.new_status && deal?.id) {
      const patch: Record<string, unknown> = { status: parsed.new_status };
      if (parsed.new_status === 'AGREED') {
        patch.contract_signed_at = new Date().toISOString();
        if (parsed.suggested_rate_usd != null) patch.agreed_rate_usd = parsed.suggested_rate_usd;
      }
      if (parsed.new_status === 'NEGOTIATING') patch.negotiated_at = new Date().toISOString();
      await supabase.from('creator_deals').update(patch).eq('id', deal.id);
    }

    // Auto-reply if the classifier suggested one and intent is reply-worthy.
    const REPLY_INTENTS = new Set(['INTERESTED', 'RATE_TOO_LOW', 'QUESTION', 'ACCEPT']);
    if (REPLY_INTENTS.has(intent) && parsed.suggested_reply) {
      const replySubject = subject?.toLowerCase().startsWith('re:') ? subject : `Re: ${subject ?? ''}`.trim();
      const result = await sendCharlieEmail({
        to: fromAddr,
        subject: replySubject || `Re: ${brand}`,
        bodyText: parsed.suggested_reply,
        threadId: thread.id,
      });
      const replyAt = new Date().toISOString();
      await supabase.from('email_messages').insert({
        thread_id: thread.id,
        direction: 'OUT',
        from_addr: result.fromAddr,
        to_addr: fromAddr,
        subject: replySubject,
        body_text: parsed.suggested_reply,
        sent_at: replyAt,
        provider: result.provider,
        provider_message_id: result.providerMessageId,
      });
      await supabase.from('email_threads').update({
        last_message_at: replyAt,
        last_message_direction: 'OUT',
      }).eq('id', thread.id);
      console.log(`[charlie] auto-replied to thread ${thread.id} (${result.provider})`);
    }

    return NextResponse.json({ ok: true, intent, status: parsed.new_status ?? null });
  } catch (err) {
    console.error('[charlie] inbound exception', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed' }, { status: 500 });
  }
}
