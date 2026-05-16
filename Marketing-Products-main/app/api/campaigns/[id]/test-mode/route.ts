import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * Test-mode helper: for every creator in this campaign without an email,
 * set their contact_info to `<GMAIL_USER>+<handle>@gmail.com` so the next
 * Launch Charlie run routes ALL emails into the same inbox via gmail
 * sub-addressing. Use this to verify the bulk-send + portal flow without
 * actually emailing strangers.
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

    const gmail = process.env.GMAIL_USER;
    if (!gmail || !gmail.includes('@')) {
      return NextResponse.json(
        { error: 'GMAIL_USER not set in .env — add it to enable test mode.' },
        { status: 400 }
      );
    }

    // Confirm the campaign belongs to the user.
    const { data: campaign } = await supabase
      .from('campaigns')
      .select('id')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();
    if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });

    // Find creators in this campaign without an email.
    const { data: deals } = await supabase
      .from('creator_deals')
      .select('influencer_id, influencers!inner(id, handle, contact_info, user_id)')
      .eq('campaign_id', id);

    const [local, domain] = gmail.split('@');
    let updated = 0;
    const updates: { handle: string; newEmail: string }[] = [];

    for (const d of deals ?? []) {
      const inf: any = (d as any).influencers;
      if (!inf || inf.contact_info) continue;
      if (inf.user_id !== user.id) continue;

      const sanitizedHandle = String(inf.handle ?? '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 30) || 'creator';
      const aliasEmail = `${local}+${sanitizedHandle}@${domain}`;
      const { error } = await supabase
        .from('influencers')
        .update({ contact_info: aliasEmail })
        .eq('id', inf.id);
      if (!error) {
        updated += 1;
        updates.push({ handle: inf.handle, newEmail: aliasEmail });
      }
    }

    console.log(`[charlie] test-mode set ${updated} creator emails to gmail aliases`);
    return NextResponse.json({ updated, updates });
  } catch (err) {
    console.error('[charlie] test-mode exception', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed' }, { status: 500 });
  }
}
