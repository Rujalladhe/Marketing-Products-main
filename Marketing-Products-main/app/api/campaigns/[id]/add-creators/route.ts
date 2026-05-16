import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { data: campaign } = await supabase
      .from('campaigns')
      .select('id, user_id')
      .eq('id', id)
      .single();

    if (!campaign || campaign.user_id !== user.id) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    const { influencer_ids } = await request.json();
    if (!Array.isArray(influencer_ids) || influencer_ids.length === 0) {
      return NextResponse.json({ error: 'influencer_ids required' }, { status: 400 });
    }

    const rows = influencer_ids.map((influencer_id: string) => ({
      campaign_id: id,
      influencer_id,
      status: 'SOURCED' as const,
    }));

    const { data, error } = await supabase
      .from('creator_deals')
      .upsert(rows, { onConflict: 'campaign_id,influencer_id', ignoreDuplicates: true })
      .select('id');

    if (error) {
      console.error('[pipeline] add-creators error', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ inserted: data?.length ?? 0 });
  } catch (err) {
    console.error('[pipeline] add-creators exception', err);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
