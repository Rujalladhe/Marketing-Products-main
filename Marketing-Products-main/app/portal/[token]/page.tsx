import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { PortalChat } from '@/components/portal/PortalChat';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ token: string }>;
}

// We deliberately use the service-role client here because the visitor is
// unauthenticated — possession of the token is the auth. We scope every query
// to that single token so nothing else leaks.
function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

export default async function PortalPage({ params }: PageProps) {
  const { token } = await params;
  const supabase = adminClient();

  const { data: deal } = await supabase
    .from('creator_deals')
    .select(`
      id, status, agreed_rate_usd, portal_token,
      influencers(handle, followers, notes),
      campaigns(name, type, budget_usd, target_creator_count, products(name, description, url))
    `)
    .eq('portal_token', token)
    .single();

  if (!deal) notFound();

  const inf: any = (deal as any).influencers;
  const camp: any = (deal as any).campaigns;
  const product: any = camp?.products;
  const brand = product?.name || camp?.name || 'a brand';

  // Pull existing chat history (channel=portal) so the creator sees prior turns on reload.
  const { data: thread } = await supabase
    .from('email_threads')
    .select('id')
    .eq('creator_deal_id', deal.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  let history: Array<{ role: 'creator' | 'charlie'; text: string; at: string }> = [];
  if (thread) {
    const { data: msgs } = await supabase
      .from('email_messages')
      .select('direction, body_text, created_at, channel')
      .eq('thread_id', thread.id)
      .eq('channel', 'portal')
      .order('created_at', { ascending: true });
    history = (msgs ?? []).map(m => ({
      role: m.direction === 'IN' ? 'creator' : 'charlie',
      text: m.body_text ?? '',
      at: m.created_at,
    }));
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-[#E2E8F0] px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#5E6AD2] flex items-center justify-center text-white font-bold">
            {brand.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="text-[10px] font-black text-[#94A3B8] uppercase tracking-[0.2em]">Brand Outreach</p>
            <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">{brand} × @{inf?.handle ?? 'you'}</h1>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-black text-[#94A3B8] uppercase tracking-[0.2em]">Status</p>
          <p className="text-sm font-bold text-[#0F172A]">{deal.status}</p>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto p-6 flex flex-col gap-6">
        {/* Deal context card */}
        <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-3 shadow-sm">
          <p className="text-[10px] font-black text-[#5E6AD2] uppercase tracking-[0.2em]">The Brief</p>
          <h2 className="text-xl font-bold text-[#0F172A]">{product?.name ?? 'Collaboration opportunity'}</h2>
          {product?.description && (
            <p className="text-sm text-[#475569] leading-relaxed line-clamp-3">{product.description}</p>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <span className="px-3 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-bold text-[#475569]">
              {camp?.type === 'GIFTING' ? 'Gifting collab' : 'Paid collab'}
            </span>
            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700">
              Default deliverables: 1 reel + 3 stories
            </span>
          </div>
        </section>

        {/* Charlie chat */}
        <PortalChat
          token={token}
          dealStatus={deal.status}
          creatorHandle={inf?.handle ?? ''}
          brand={brand}
          initialHistory={history}
        />
      </main>

      <footer className="text-center py-4 text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest">
        Negotiated by Charlie — an AI agent for {brand}. Real human at {brand} reviews every agreed deal.
      </footer>
    </div>
  );
}
