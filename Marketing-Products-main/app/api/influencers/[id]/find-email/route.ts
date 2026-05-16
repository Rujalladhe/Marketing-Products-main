import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { discoverInfluencers } from '@/lib/apify/client';
import { findEmailForCreator } from '@/lib/influencers/find-email';

export const maxDuration = 60;

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { data: inf } = await supabase
      .from('influencers')
      .select('id, handle, notes, contact_info')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (!inf) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Re-scrape this single creator via Apify to pick up externalUrl + fresh bio.
    let externalUrl: string | null = null;
    let biography: string | null = inf.notes ?? null;
    let businessEmail: string | null = null;
    let fullName: string | null = null;

    try {
      const fresh = await discoverInfluencers([inf.handle], 1);
      const item = fresh[0];
      if (item) {
        externalUrl = item.externalUrl ?? null;
        biography = item.biography ?? biography;
        businessEmail = item.businessEmail ?? null;
        fullName = item.fullName ?? null;
      }
    } catch (e) {
      console.warn(`[charlie] find-email: Apify re-scrape failed for @${inf.handle}`, e);
    }

    const { email, source } = await findEmailForCreator({
      handle: inf.handle,
      fullName,
      businessEmail,
      biography,
      externalUrl,
    });

    if (!email) {
      return NextResponse.json({ found: false, source, externalUrl, message: 'No public email found.' });
    }

    await supabase.from('influencers').update({ contact_info: email }).eq('id', id);
    console.log(`[charlie] find-email: @${inf.handle} -> ${email} (${source})`);
    return NextResponse.json({ found: true, email, source });
  } catch (err) {
    console.error('[charlie] find-email exception', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed' }, { status: 500 });
  }
}
