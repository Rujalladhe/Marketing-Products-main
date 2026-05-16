import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { callGroq } from '@/lib/groq/client';
import { OUTREACH_SYSTEM, buildOutreachUserPrompt } from '@/lib/prompts/charlie';
import { sendCharlieEmail } from '@/lib/email/resend';

export const maxDuration = 120;

/**
 * Launch outreach for every SOURCED creator in a campaign.
 * Phase 1: drafts personalized email via Groq, logs it as an OUT message,
 * moves the deal to CONTACTED. Phase 2 will swap the "log" for Resend send.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { data: campaign } = await supabase
      .from('campaigns')
      .select('*, products(name, description, url)')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();
    if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });

    const { data: deals } = await supabase
      .from('creator_deals')
      .select('id, status, influencer_id, portal_token, influencers(handle, contact_info, notes)')
      .eq('campaign_id', id)
      .eq('status', 'SOURCED');

    if (!deals || deals.length === 0) {
      return NextResponse.json({ sent: 0, message: 'No SOURCED creators. Run Auto-Source first.' });
    }

    const product = (campaign as any).products;
    const brand = product?.name || campaign.name;
    const target = Math.max(campaign.target_creator_count || deals.length, 1);
    const maxRate = Math.round((Number(campaign.budget_usd) / target) * 1.3);

    let sent = 0;
    let logged = 0;
    const errors: string[] = [];

    const appUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    for (const deal of deals) {
      const inf = (deal as any).influencers;
      if (!inf) continue;
      if (!inf.contact_info) {
        errors.push(`@${inf.handle}: no email on file, skipped`);
        continue;
      }

      try {
        // Ensure deal has a portal token (migration 003 backfills, but be safe).
        let token: string | null = (deal as any).portal_token ?? null;
        if (!token) {
          const { data: refreshed } = await supabase
            .from('creator_deals')
            .update({ portal_token: crypto.randomUUID() })
            .eq('id', deal.id)
            .select('portal_token')
            .single();
          token = refreshed?.portal_token ?? null;
        }
        if (!token) {
          errors.push(`@${inf.handle}: no portal token`);
          continue;
        }
        const portalUrl = `${appUrl}/portal/${token}`;

        // 1. Draft a personalized email via Groq.
        const userPrompt = buildOutreachUserPrompt({
          brand,
          productName: product?.name ?? brand,
          productDescription: product?.description ?? null,
          productUrl: product?.url ?? null,
          creatorHandle: inf.handle,
          creatorBio: inf.notes ?? null,
          campaignType: campaign.type,
          maxRate,
          portalUrl,
        });
        const raw = await callGroq(OUTREACH_SYSTEM, userPrompt, {
          parseJson: true,
          temperature: 0.7,
          maxTokens: 600,
        });

        let subject = `Quick collab — ${brand}`;
        let body = '';
        try {
          const parsed = JSON.parse(raw);
          if (typeof parsed.subject === 'string') subject = parsed.subject;
          if (typeof parsed.body === 'string') body = parsed.body;
        } catch {
          console.error(`[charlie] outreach JSON parse failed for @${inf.handle}`, raw);
        }
        // Guarantee the portal URL is in the body even if the LLM forgot.
        if (body && !body.includes(portalUrl)) {
          body = body.replace('{{PORTAL_URL}}', portalUrl);
          if (!body.includes(portalUrl)) {
            body = `${body.trim()}\n\nInterested? Reply here in 30 seconds → ${portalUrl}`;
          }
        }
        if (!body) {
          errors.push(`@${inf.handle}: empty body`);
          continue;
        }

        // 2. Create thread first (we need its id for the Reply-To alias).
        const toAddr = inf.contact_info;
        const sentAt = new Date().toISOString();

        const { data: thread, error: tErr } = await supabase
          .from('email_threads')
          .insert({
            creator_deal_id: deal.id,
            subject,
            status: 'OPEN',
            last_message_at: sentAt,
            last_message_direction: 'OUT',
            next_followup_at: new Date(Date.now() + 3 * 86400_000).toISOString(),
          })
          .select('*')
          .single();
        if (tErr || !thread) {
          errors.push(`@${inf.handle}: thread ${tErr?.message}`);
          continue;
        }

        // 3. Send via Gmail SMTP / Resend / log-only depending on env.
        const result = await sendCharlieEmail({
          to: toAddr,
          subject,
          bodyText: body,
          threadId: thread.id,
          brandName: brand,
        });

        const { error: mErr } = await supabase.from('email_messages').insert({
          thread_id: thread.id,
          direction: 'OUT',
          from_addr: result.fromAddr,
          to_addr: toAddr,
          subject,
          body_text: body,
          sent_at: sentAt,
          provider: result.provider,
          provider_message_id: result.providerMessageId,
        });
        if (mErr) {
          errors.push(`@${inf.handle}: message ${mErr.message}`);
          continue;
        }

        await supabase.from('creator_deals').update({ status: 'CONTACTED' }).eq('id', deal.id);
        if (result.sent) {
          sent += 1;
          console.log(`[charlie] sent to @${inf.handle} (${toAddr}) via Resend id=${result.providerMessageId}`);
        } else {
          logged += 1;
          if (result.error) errors.push(`@${inf.handle}: ${result.error}`);
          console.warn(`[charlie] logged-only for @${inf.handle} (${toAddr}) — ${result.error ?? 'no API key'}`);
        }
      } catch (e) {
        console.error(`[charlie] outreach failed for @${inf.handle}`, e);
        errors.push(`@${inf.handle}: ${(e as Error).message}`);
      }
    }

    // Move campaign to LIVE.
    await supabase.from('campaigns').update({ status: 'LIVE' }).eq('id', id);

    return NextResponse.json({ sent, logged, total: deals.length, errors });
  } catch (err) {
    console.error('[charlie] launch exception', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed' }, { status: 500 });
  }
}
