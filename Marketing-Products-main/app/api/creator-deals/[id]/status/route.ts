import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { CREATOR_DEAL_STATUSES } from '@/types';
import { sendBriefForDeal } from '@/lib/charlie/send-brief';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { status } = await request.json();
    if (!CREATOR_DEAL_STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    const patch: Record<string, unknown> = { status };
    const now = new Date().toISOString();
    if (status === 'NEGOTIATING') patch.negotiated_at = now;
    if (status === 'AGREED') patch.contract_signed_at = patch.contract_signed_at ?? now;
    if (status === 'PAID') patch.paid_at = now;

    const { data, error } = await supabase
      .from('creator_deals')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      console.error('[pipeline] status error', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // AGREED → fire the brief (idempotent). NO invoice here — payment slip
    // fires automatically when the AI approves the creator's submission. See
    // app/api/portal/[token]/submit-content/route.ts.
    if (status === 'AGREED') {
      void sendBriefForDeal(id);
    }

    return NextResponse.json({ deal: data });
  } catch (err) {
    console.error('[pipeline] status exception', err);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
