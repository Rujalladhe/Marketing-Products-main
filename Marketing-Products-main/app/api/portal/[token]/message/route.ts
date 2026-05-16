import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { callGroq } from '@/lib/groq/client';
import { PORTAL_CHAT_SYSTEM, buildPortalChatUserPrompt } from '@/lib/prompts/charlie';
import { sendBriefForDeal } from '@/lib/charlie/send-brief';

export const maxDuration = 60;

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

const GREETING_MARKER = '__GREETING__';

// Short affirmative replies that should count as ACCEPT when they immediately
// follow a Charlie message containing a specific dollar amount. The model
// occasionally misclassifies these — this is a deterministic safety net.
const AFFIRMATIVE_RE = /^\s*(y(es|a|ea|eah|up|ep)?|sure|ok(ay)?|deal|fine|cool|sounds good|works for me|i'?m comfortable|not an issue|no(t an)? issue|lets? do it|let's do it|alright)\s*[.!]?\s*$/i;

function extractLastOfferedRate(history: Array<{ role: 'creator' | 'charlie'; text: string }>): number | null {
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i];
    if (m.role !== 'charlie') continue;
    const match = m.text.match(/\$\s*(\d{2,5}(?:\.\d{1,2})?)/);
    if (match) return Math.round(Number(match[1]));
  }
  return null;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const { text } = await request.json();
    if (typeof text !== 'string' || !text.trim()) {
      return NextResponse.json({ error: 'Empty message' }, { status: 400 });
    }

    const supabase = adminClient();
    const { data: deal } = await supabase
      .from('creator_deals')
      .select(`
        id, status, agreed_rate_usd,
        influencers(handle),
        campaigns(name, type, budget_usd, target_creator_count, products(name, description))
      `)
      .eq('portal_token', token)
      .single();

    if (!deal) return NextResponse.json({ error: 'Invalid portal link' }, { status: 404 });

    // Don't let a creator keep negotiating after the deal is closed.
    if (deal.status === 'AGREED' || deal.status === 'DECLINED') {
      return NextResponse.json({ reply: null, new_status: deal.status });
    }

    const camp: any = (deal as any).campaigns;
    const product: any = camp?.products;
    const handle = (deal as any).influencers?.handle ?? '';
    const brand = product?.name || camp?.name || 'our brand';
    const target = Math.max(camp?.target_creator_count || 5, 1);
    const maxRate = Math.round((Number(camp?.budget_usd || 0) / target) * 1.3);

    // Find or create the thread used to log this conversation.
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
        .insert({
          creator_deal_id: deal.id,
          subject: `Portal chat — ${brand}`,
          status: 'OPEN',
        })
        .select('*')
        .single();
      thread = created;
    }
    if (!thread) return NextResponse.json({ error: 'Could not create thread' }, { status: 500 });

    const isGreeting = text === GREETING_MARKER;

    // Persist the creator's message (unless this is the synthetic greeting trigger).
    const nowIso = new Date().toISOString();
    if (!isGreeting) {
      await supabase.from('email_messages').insert({
        thread_id: thread.id,
        direction: 'IN',
        from_addr: `IG:@${handle}`,
        to_addr: 'charlie@portal',
        body_text: text,
        received_at: nowIso,
        channel: 'portal',
      });
    }

    // Build full history for context.
    const { data: msgs } = await supabase
      .from('email_messages')
      .select('direction, body_text, channel')
      .eq('thread_id', thread.id)
      .eq('channel', 'portal')
      .order('created_at', { ascending: true });

    const history = (msgs ?? []).map(m => ({
      role: (m.direction === 'IN' ? 'creator' : 'charlie') as 'creator' | 'charlie',
      text: m.body_text ?? '',
    }));

    // Ask Charlie for the next move.
    const userPrompt = buildPortalChatUserPrompt({
      brand,
      productName: product?.name ?? brand,
      productDescription: product?.description ?? null,
      campaignType: camp?.type ?? 'PAID',
      maxRate,
      creatorHandle: handle,
      history,
      latestMessage: isGreeting ? '(creator just opened the portal — greet them)' : text,
    });

    const raw = await callGroq(PORTAL_CHAT_SYSTEM, userPrompt, {
      parseJson: true,
      temperature: 0.6,
      maxTokens: 600,
    });

    let intent = 'OTHER';
    let newStatus: string | null = null;
    let agreedRate: number | null = null;
    let reply = '';
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed.intent === 'string') intent = parsed.intent;
      if (parsed.new_status === null || typeof parsed.new_status === 'string') newStatus = parsed.new_status;
      if (typeof parsed.agreed_rate_usd === 'number') agreedRate = parsed.agreed_rate_usd;
      if (typeof parsed.reply === 'string') reply = parsed.reply;
    } catch {
      console.error('[charlie] portal chat JSON parse failed', raw);
    }
    if (!reply) reply = "Sorry, I glitched. Could you say that again?";

    // Safety net: if the model failed to detect ACCEPT but the creator clearly
    // accepted a price Charlie just quoted, force the deal closed at that price.
    // Prevents the "negotiates against itself" failure mode.
    if (!isGreeting && intent !== 'ACCEPT' && intent !== 'DECLINED' && AFFIRMATIVE_RE.test(text)) {
      const lastOffered = extractLastOfferedRate(history);
      if (lastOffered != null && lastOffered > 0) {
        const camp_type = camp?.type ?? 'PAID';
        intent = 'ACCEPT';
        newStatus = 'AGREED';
        agreedRate = camp_type === 'GIFTING' ? 0 : lastOffered;
        reply = `Deal — $${lastOffered} locked in. You'll get a brief by email in a minute with everything you need. Thanks @${handle}!`;
        console.log(`[portal] @${handle} — safety-net ACCEPT at $${lastOffered}`);
      }
    }

    // Persist Charlie's reply.
    await supabase.from('email_messages').insert({
      thread_id: thread.id,
      direction: 'OUT',
      from_addr: 'charlie@portal',
      to_addr: `IG:@${handle}`,
      body_text: reply,
      sent_at: new Date().toISOString(),
      channel: 'portal',
      classified_intent: intent as any,
    });

    await supabase.from('email_threads').update({
      last_message_at: new Date().toISOString(),
      last_message_direction: 'OUT',
    }).eq('id', thread.id);

    // Apply status / rate changes.
    if (newStatus) {
      const patch: Record<string, unknown> = { status: newStatus };
      if (newStatus === 'NEGOTIATING') patch.negotiated_at = new Date().toISOString();
      if (newStatus === 'AGREED') {
        patch.contract_signed_at = new Date().toISOString();
        if (agreedRate != null) patch.agreed_rate_usd = agreedRate;
      }
      await supabase.from('creator_deals').update(patch).eq('id', deal.id);
    }

    // If we just hit AGREED, fire the structured brief email in the background.
    // The portal returns to the creator immediately; the brief lands in their
    // inbox a few seconds later.
    // NOTE: invoice/payment slip is intentionally NOT sent here. It only fires
    // when the deal moves to LIVE — i.e., after the creator has actually
    // published the approved content. See app/api/creator-deals/[id]/status.
    if (newStatus === 'AGREED') {
      void sendBriefForDeal(deal.id);
    }

    console.log(`[portal] @${handle} → intent=${intent} status=${newStatus ?? '-'} rate=${agreedRate ?? '-'}`);
    return NextResponse.json({ reply, intent, new_status: newStatus, agreed_rate_usd: agreedRate });
  } catch (err) {
    console.error('[portal] message exception', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed' }, { status: 500 });
  }
}
