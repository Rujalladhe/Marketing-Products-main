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

  const { data: thread } = await supabase
    .from('email_threads')
    .select('*')
    .eq('creator_deal_id', id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!thread) return NextResponse.json({ thread: null, messages: [] });

  const { data: messages } = await supabase
    .from('email_messages')
    .select('*')
    .eq('thread_id', thread.id)
    .order('created_at', { ascending: true });

  return NextResponse.json({ thread, messages: messages ?? [] });
}
