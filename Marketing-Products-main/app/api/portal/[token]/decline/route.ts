import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const { reason } = await request.json().catch(() => ({}));
    const supabase = adminClient();

    const { data: deal } = await supabase
      .from('creator_deals')
      .select('id, status, influencers(handle), campaigns(name, products(name))')
      .eq('portal_token', token)
      .single();
    if (!deal) return NextResponse.json({ error: 'Invalid portal link' }, { status: 404 });
    if (deal.status === 'AGREED' || deal.status === 'DECLINED') {
      return NextResponse.json({ status: deal.status });
    }

    const handle = (deal as any).influencers?.handle ?? '';
    const brand = (deal as any).campaigns?.products?.name || (deal as any).campaigns?.name || 'the brand';

    // Find or create the thread so we can log the decline.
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
        .insert({ creator_deal_id: deal.id, subject: `Portal chat — ${brand}`, status: 'CLOSED' })
        .select('*')
        .single();
      thread = created;
    }

    const reasonText = typeof reason === 'string' && reason.trim() ? reason.trim() : null;
    const noteText = reasonText
      ? `Creator declined via portal. Reason: "${reasonText}"`
      : `Creator declined via portal (clicked "Not Interested").`;

    await supabase.from('email_messages').insert({
      thread_id: thread!.id,
      direction: 'IN',
      from_addr: `IG:@${handle}`,
      to_addr: 'charlie@portal',
      body_text: noteText,
      received_at: new Date().toISOString(),
      channel: 'portal',
      classified_intent: 'DECLINED',
    });

    const farewell = `Totally understood, @${handle} — appreciate you taking a look. Wishing you well with your work.\n\nCharlie — outreach @ ${brand}`;
    await supabase.from('email_messages').insert({
      thread_id: thread!.id,
      direction: 'OUT',
      from_addr: 'charlie@portal',
      to_addr: `IG:@${handle}`,
      body_text: farewell,
      sent_at: new Date().toISOString(),
      channel: 'portal',
    });

    await supabase
      .from('email_threads')
      .update({ status: 'CLOSED', last_message_at: new Date().toISOString(), last_message_direction: 'OUT', next_followup_at: null })
      .eq('id', thread!.id);

    await supabase
      .from('creator_deals')
      .update({ status: 'DECLINED' })
      .eq('id', deal.id);

    console.log(`[portal] @${handle} declined via button${reasonText ? ` (reason: ${reasonText})` : ''}`);
    return NextResponse.json({ status: 'DECLINED', farewell });
  } catch (err) {
    console.error('[portal] decline exception', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed' }, { status: 500 });
  }
}
