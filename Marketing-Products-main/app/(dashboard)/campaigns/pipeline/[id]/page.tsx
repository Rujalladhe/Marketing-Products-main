import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/dashboard/Header';
import { createClient } from '@/lib/supabase/server';
import { CampaignKanban } from '@/components/campaigns/CampaignKanban';
import { ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function CampaignPipelinePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: campaign } = await supabase
    .from('campaigns')
    .select('*')
    .eq('id', id)
    .eq('user_id', user!.id)
    .single();

  if (!campaign) notFound();

  const { data: deals } = await supabase
    .from('creator_deals')
    .select('*, portal_token, last_submission_verdict, last_submission_at, influencers(id, handle, followers, niche, contact_info, notes), email_threads(id, last_message_at, last_message_direction, followup_count, status)')
    .eq('campaign_id', id)
    .order('created_at', { ascending: false });

  return (
    <div className="bg-white min-h-screen">
      <Header title={campaign.name} subtitle={`${campaign.type} · Budget $${Number(campaign.budget_usd).toLocaleString()} · Target ${campaign.target_creator_count}`} />

      <div className="px-10 pt-6">
        <Link
          href="/campaigns/pipeline"
          className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-[#64748B] hover:text-[#5E6AD2]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> All Campaigns
        </Link>
      </div>

      <div className="p-10 pt-6">
        <CampaignKanban campaign={campaign} initialDeals={(deals ?? []) as any[]} />
      </div>
    </div>
  );
}
