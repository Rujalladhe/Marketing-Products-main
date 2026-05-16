import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { callGroq } from '@/lib/groq/client';
import { FOLLOWUP_SYSTEM, buildFollowupUserPrompt } from '@/lib/prompts/charlie';
import { sendCharlieEmail } from '@/lib/email/resend';

export const maxDuration = 120;

const FOLLOWUP_INTERVALS_DAYS = [3, 5, 7, 10];

export async function POST(_request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const nowIso = new Date().toISOString();

    // Find open threads owned by this user that are due for a follow-up.
    // Done in two steps because PostgREST nested filters are awkward.
    const { data: threads } = await supabase
      .from('email_threads')
      .select('*, creator_deals(id, status, influencers(handle), campaigns(user_id, name, products(name)))')
      .eq('status', 'OPEN')
      .eq('last_message_direction', 'OUT')
      .lt('followup_count', FOLLOWUP_INTERVALS_DAYS.length)
      .lte('next_followup_at', nowIso);

    const myThreads = (threads ?? []).filter((t: any) =>
      t.creator_deals?.campaigns?.user_id === user.id &&
      t.creator_deals?.status === 'CONTACTED'
    );

    let sent = 0;
    const errors: string[] = [];

    for (const t of myThreads) {
      const deal: any = (t as any).creator_deals;
      const campaign = deal.campaigns;
      const product = campaign.products;
      const handle = deal.influencers?.handle ?? '';
      const brand = product?.name || campaign.name;

      try {
        const raw = await callGroq(
          FOLLOWUP_SYSTEM,
          buildFollowupUserPrompt({
            brand,
            productName: product?.name ?? brand,
            creatorHandle: handle,
            previousSubject: t.subject ?? `Quick collab — ${brand}`,
            followupNumber: t.followup_count + 1,
          }),
          { parseJson: true, temperature: 0.6, maxTokens: 500 }
        );

        let subject = `Re: ${t.subject ?? brand}`;
        let body = '';
        try {
          const parsed = JSON.parse(raw);
          if (typeof parsed.subject === 'string') subject = parsed.subject;
          if (typeof parsed.body === 'string') body = parsed.body;
        } catch {
          errors.push(`thread ${t.id}: bad JSON`);
          continue;
        }
        if (!body) { errors.push(`thread ${t.id}: empty body`); continue; }

        // Get the creator's email from the most recent OUT message.
        const { data: lastOut } = await supabase
          .from('email_messages')
          .select('to_addr')
          .eq('thread_id', t.id)
          .eq('direction', 'OUT')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!lastOut?.to_addr) { errors.push(`thread ${t.id}: no recipient`); continue; }

        const result = await sendCharlieEmail({
          to: lastOut.to_addr,
          subject,
          bodyText: body,
          threadId: t.id,
        });

        const sentAt = new Date().toISOString();
        const nextInterval = FOLLOWUP_INTERVALS_DAYS[Math.min(t.followup_count + 1, FOLLOWUP_INTERVALS_DAYS.length - 1)];
        const nextAt = new Date(Date.now() + nextInterval * 86400_000).toISOString();

        await supabase.from('email_messages').insert({
          thread_id: t.id,
          direction: 'OUT',
          from_addr: result.fromAddr,
          to_addr: lastOut.to_addr,
          subject,
          body_text: body,
          sent_at: sentAt,
          provider: result.provider,
          provider_message_id: result.providerMessageId,
        });

        await supabase.from('email_threads').update({
          followup_count: t.followup_count + 1,
          last_message_at: sentAt,
          last_message_direction: 'OUT',
          next_followup_at: t.followup_count + 1 < FOLLOWUP_INTERVALS_DAYS.length ? nextAt : null,
        }).eq('id', t.id);

        sent += 1;
        console.log(`[cadence] sent F/U #${t.followup_count + 1} to ${lastOut.to_addr} (thread ${t.id})`);
      } catch (e) {
        errors.push(`thread ${t.id}: ${(e as Error).message}`);
        console.error('[cadence] error', e);
      }
    }

    return NextResponse.json({ candidates: myThreads.length, sent, errors });
  } catch (err) {
    console.error('[cadence] exception', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed' }, { status: 500 });
  }
}
