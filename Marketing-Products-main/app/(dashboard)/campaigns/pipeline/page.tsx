import Link from 'next/link';
import { Header } from '@/components/dashboard/Header';
import { createClient } from '@/lib/supabase/server';
import { Megaphone, Users, DollarSign, ArrowRight, Plus } from 'lucide-react';
import { NewCampaignDialog } from '@/components/campaigns/NewCampaignDialog';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function CampaignsPipelinePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: campaigns } = await supabase
    .from('campaigns')
    .select('*, creator_deals(id,status)')
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false });

  const { data: products } = await supabase
    .from('products')
    .select('id,name')
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false });

  const list = campaigns ?? [];

  const statusColor: Record<string, string> = {
    DRAFT: 'bg-slate-100 text-slate-500 border-slate-200',
    LIVE: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    PAUSED: 'bg-amber-50 text-amber-600 border-amber-200',
    COMPLETED: 'bg-[#5E6AD2]/10 text-[#5E6AD2] border-[#5E6AD2]/20',
  };

  return (
    <div className="bg-white min-h-screen">
      <Header title="Campaign Pipeline" subtitle="Manage every creator deal as a stateful workflow" />

      <div className="p-10 space-y-12">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-10">
          <div>
            <p className="text-[#0F172A] text-2xl font-bold tracking-tight">Active Campaigns</p>
            <p className="text-[#64748B] text-xs font-black uppercase tracking-[0.2em] mt-1">
              {list.length} Pipeline{list.length === 1 ? '' : 's'}
            </p>
          </div>
          <NewCampaignDialog products={products ?? []} />
        </div>

        {list.length === 0 ? (
          <div className="dashboard-surface py-40 border-2 border-dashed border-[#E2E8F0] flex flex-col items-center justify-center text-center space-y-8 bg-[#F8FAFC]">
            <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center border border-[#E2E8F0] shadow-premium">
              <Megaphone className="w-10 h-10 text-[#94A3B8]" />
            </div>
            <div className="space-y-3">
              <p className="text-lg font-bold text-[#0F172A]">No campaigns yet</p>
              <p className="text-sm font-medium text-[#64748B]">
                Spin up a campaign, add creators from Discovery, and let Charlie run the outreach.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-10">
            {list.map((c: any) => {
              const deals = (c.creator_deals ?? []) as { status: string }[];
              const liveCount = deals.filter(d => ['CONTACTED','NEGOTIATING','AGREED','BRIEFED','CONTENT_SUBMITTED','APPROVED','LIVE'].includes(d.status)).length;
              return (
                <Link
                  key={c.id}
                  href={`/campaigns/pipeline/${c.id}`}
                  className="group dashboard-surface bg-white hover:bg-[#F8FAFC] p-8 space-y-8 flex flex-col h-[420px] shadow-premium hover:shadow-lifted transition-all border-b-4 border-b-[#E2E8F0] hover:border-b-[#5E6AD2]"
                >
                  <div className="flex items-start justify-between">
                    <div className="w-14 h-14 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shadow-sm group-hover:bg-white">
                      <Megaphone className="w-7 h-7 text-[#64748B] group-hover:text-[#5E6AD2]" />
                    </div>
                    <div className={cn('px-4 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-widest shadow-sm', statusColor[c.status] ?? statusColor.DRAFT)}>
                      {c.status}
                    </div>
                  </div>

                  <div className="space-y-2 flex-1">
                    <h3 className="text-lg font-bold text-[#0F172A] tracking-tight">{c.name}</h3>
                    <p className="text-xs font-black uppercase tracking-widest text-[#94A3B8]">
                      {c.type} · Target {c.target_creator_count}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] text-center shadow-sm">
                      <p className="text-base font-black text-[#5E6AD2]">{deals.length}</p>
                      <p className="text-[9px] font-black text-[#94A3B8] uppercase">Deals</p>
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] text-center shadow-sm">
                      <p className="text-base font-black text-emerald-500">{liveCount}</p>
                      <p className="text-[9px] font-black text-[#94A3B8] uppercase">Active</p>
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] text-center shadow-sm">
                      <p className="text-base font-black text-[#38BDF8]">${Number(c.budget_usd).toLocaleString()}</p>
                      <p className="text-[9px] font-black text-[#94A3B8] uppercase">Budget</p>
                    </div>
                  </div>

                  <button className="w-full h-11 btn-primary text-xs font-black uppercase tracking-widest">
                    Open Pipeline <ArrowRight className="w-3.5 h-3.5 ml-2" />
                  </button>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
