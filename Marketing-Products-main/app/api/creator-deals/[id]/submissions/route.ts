import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // RLS ensures only the deal's brand owner can read these rows.
  const { data: submissions } = await supabase
    .from('content_submissions')
    .select('id, image_url, verdict, ad_readiness_score, image_quality_score, unsafe_flagged, rejection_reasons, moderation_result, created_at')
    .eq('creator_deal_id', id)
    .order('created_at', { ascending: false })
    .limit(20);

  return NextResponse.json({ submissions: submissions ?? [] });
}
