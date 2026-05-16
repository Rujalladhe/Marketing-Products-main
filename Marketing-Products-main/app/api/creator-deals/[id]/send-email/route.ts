import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sendCharlieEmail } from '@/lib/email/resend';

// Phase 2: real send via Resend (falls back to log-only without a key).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { subject, body } = await request.json();
    if (!subject || !body) {
      return NextResponse.json({ error: 'subject and body required' }, { status: 400 });
    }

    const { data: deal, error: dealErr } = await supabase
      .from('creator_deals')
      .select('id, status, influencer_id, influencers(handle, contact_info)')
      .eq('id', id)
      .single();
    if (dealErr || !deal) return NextResponse.json({ error: 'Deal not found' }, { status: 404 });

    const influencer = (deal as any).influencers;
    if (!influencer?.contact_info) {
      return NextResponse.json(
        { error: `@${influencer?.handle ?? 'creator'} has no email on file — Charlie can't contact them yet.` },
        { status: 400 }
      );
    }
    const toAddr = influencer.contact_info;

    let { data: thread } = await supabase
      .from('email_threads')
      .select('*')
      .eq('creator_deal_id', id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!thread) {
      const { data: created, error: tErr } = await supabase
        .from('email_threads')
        .insert({
          creator_deal_id: id,
          subject,
          status: 'OPEN',
        })
        .select('*')
        .single();
      if (tErr) return NextResponse.json({ error: tErr.message }, { status: 500 });
      thread = created;
    }

    const sentAt = new Date().toISOString();
    const result = await sendCharlieEmail({
      to: toAddr,
      subject,
      bodyText: body,
      threadId: thread!.id,
    });

    const { data: message, error: mErr } = await supabase
      .from('email_messages')
      .insert({
        thread_id: thread!.id,
        direction: 'OUT',
        from_addr: result.fromAddr,
        to_addr: toAddr,
        subject,
        body_text: body,
        sent_at: sentAt,
        provider: result.provider,
        provider_message_id: result.providerMessageId,
      })
      .select('*')
      .single();
    if (mErr) return NextResponse.json({ error: mErr.message }, { status: 500 });

    await supabase
      .from('email_threads')
      .update({
        last_message_at: sentAt,
        last_message_direction: 'OUT',
      })
      .eq('id', thread!.id);

    if (deal.status === 'SOURCED') {
      await supabase.from('creator_deals').update({ status: 'CONTACTED' }).eq('id', id);
    }

    console.log(`[charlie] ${result.sent ? 'sent' : 'logged-only'} email to ${toAddr} (deal ${id})`);
    return NextResponse.json({ message, sent: result.sent, provider: result.provider });
  } catch (err) {
    console.error('[charlie] send-email exception', err);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
