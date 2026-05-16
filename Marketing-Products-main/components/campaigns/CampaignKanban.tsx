'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CREATOR_DEAL_STATUSES, type CreatorDealStatus } from '@/types';
import { CreatorDealDrawer } from '@/components/campaigns/CreatorDealDrawer';
import { AddCreatorsDialog } from '@/components/campaigns/AddCreatorsDialog';
import { PortalLinksPanel } from '@/components/campaigns/PortalLinksPanel';
import { cn } from '@/lib/utils';
import { Camera, Loader2, Sparkles, Rocket, Mail, MailX, RefreshCw, FlaskConical, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';

type SubmissionVerdict = 'APPROVE' | 'REVIEW' | 'REJECT';

type DealWithJoins = {
  id: string;
  campaign_id: string;
  influencer_id: string;
  status: CreatorDealStatus;
  agreed_rate_usd: number | null;
  revenue_attributed_usd: number;
  portal_token: string | null;
  last_submission_verdict: SubmissionVerdict | null;
  last_submission_at: string | null;
  created_at: string;
  influencers: {
    id: string;
    handle: string;
    followers: number | null;
    niche: string[] | null;
    contact_info: string | null;
    notes: string | null;
    email?: string | null;
  } | null;
  email_threads: Array<{
    id: string;
    last_message_at: string | null;
    last_message_direction: 'IN' | 'OUT' | null;
    followup_count: number;
    status: string;
  }> | null;
};

const COLUMNS: { status: CreatorDealStatus; label: string; tone: string }[] = [
  { status: 'SOURCED',           label: 'Sourced',          tone: 'bg-slate-50 border-slate-200 text-slate-600' },
  { status: 'CONTACTED',         label: 'Contacted',        tone: 'bg-sky-50 border-sky-200 text-sky-600' },
  { status: 'NEGOTIATING',       label: 'Negotiating',      tone: 'bg-violet-50 border-violet-200 text-violet-600' },
  { status: 'AGREED',            label: 'Agreed',           tone: 'bg-indigo-50 border-indigo-200 text-indigo-600' },
  { status: 'BRIEFED',           label: 'Briefed',          tone: 'bg-blue-50 border-blue-200 text-blue-600' },
  { status: 'CONTENT_SUBMITTED', label: 'Submitted',        tone: 'bg-amber-50 border-amber-200 text-amber-600' },
  { status: 'APPROVED',          label: 'Approved',         tone: 'bg-emerald-50 border-emerald-200 text-emerald-600' },
  { status: 'PAID',              label: 'Paid',             tone: 'bg-teal-50 border-teal-200 text-teal-600' },
  { status: 'REPORTING',         label: 'Reporting',        tone: 'bg-cyan-50 border-cyan-200 text-cyan-600' },
  { status: 'DECLINED',          label: 'Declined',         tone: 'bg-rose-50 border-rose-200 text-rose-600' },
  { status: 'GHOSTED',           label: 'Ghosted',          tone: 'bg-zinc-50 border-zinc-200 text-zinc-500' },
];

export function CampaignKanban({
  campaign,
  initialDeals,
}: {
  campaign: { id: string; name: string; type: string; budget_usd: number; target_creator_count: number };
  initialDeals: DealWithJoins[];
}) {
  const router = useRouter();
  const [deals, setDeals] = useState<DealWithJoins[]>(initialDeals);
  const [selected, setSelected] = useState<DealWithJoins | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<CreatorDealStatus, DealWithJoins[]>();
    for (const s of CREATOR_DEAL_STATUSES) map.set(s, []);
    for (const d of deals) map.get(d.status)?.push(d);
    return map;
  }, [deals]);

  const handleDrop = async (status: CreatorDealStatus) => {
    if (!dragging) return;
    const deal = deals.find(d => d.id === dragging);
    if (!deal || deal.status === status) { setDragging(null); return; }

    setDeals(prev => prev.map(d => d.id === dragging ? { ...d, status } : d));
    setDragging(null);

    const res = await fetch(`/api/creator-deals/${dragging}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      toast.error('Failed to move card');
      setDeals(prev => prev.map(d => d.id === dragging ? { ...d, status: deal.status } : d));
    } else {
      toast.success(`Moved to ${status}`);
    }
  };

  const onDealsAdded = () => router.refresh();

  const [sourcing, setSourcing] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [cadencing, setCadencing] = useState(false);
  const [testing, setTesting] = useState(false);

  const handleTestMode = async () => {
    if (!confirm('Test mode will set every email-less creator in THIS campaign to a Gmail alias of your own address, so all outreach lands in your inbox. Continue?')) return;
    setTesting(true);
    try {
      const res = await fetch(`/api/campaigns/${campaign.id}/test-mode`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Test mode failed');
      toast.success(`Routed ${json.updated} creator${json.updated === 1 ? '' : 's'} to your inbox`);
      router.refresh();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setTesting(false);
    }
  };

  const handleAutoSource = async () => {
    setSourcing(true);
    try {
      const res = await fetch(`/api/campaigns/${campaign.id}/auto-source`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Auto-source failed');
      if (json.inserted > 0) {
        const emailMsg = typeof json.with_email === 'number'
          ? ` · ${json.with_email}/${json.inserted} have email (rest can't be contacted yet)`
          : '';
        toast.success(`Charlie sourced ${json.inserted} creator${json.inserted === 1 ? '' : 's'}${emailMsg}`);
      } else {
        toast.message(json.message ?? 'No new creators found');
      }
      console.log('[charlie] auto-source result', json);
      router.refresh();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSourcing(false);
    }
  };

  const handleCadence = async () => {
    setCadencing(true);
    try {
      const res = await fetch(`/api/charlie/cadence`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Cadence failed');
      toast.success(`Sent ${json.sent}/${json.candidates} follow-ups`);
      if (json.errors?.length) console.warn('[cadence] errors', json.errors);
      router.refresh();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCadencing(false);
    }
  };

  const handleLaunch = async () => {
    const sourcedCount = (grouped.get('SOURCED') ?? []).length;
    if (sourcedCount === 0) return toast.error('No SOURCED creators. Run Auto-Source first.');
    if (!confirm(`Launch Charlie? He will draft + send personalized outreach to ${sourcedCount} creator${sourcedCount === 1 ? '' : 's'}.`)) return;
    setLaunching(true);
    try {
      const res = await fetch(`/api/campaigns/${campaign.id}/launch`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Launch failed');
      toast.success(`Outreach sent to ${json.sent}/${json.total} creators`);
      if (json.errors?.length) console.warn('[charlie] launch errors', json.errors);
      router.refresh();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-[#64748B]">
          {deals.length} creator{deals.length === 1 ? '' : 's'} in pipeline
        </p>
        <div className="flex gap-3">
          <button
            onClick={handleAutoSource}
            disabled={sourcing}
            className="btn-secondary h-11 px-5 text-xs font-black uppercase tracking-widest"
          >
            {sourcing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
            Auto-Source with AI
          </button>
          <button
            onClick={handleLaunch}
            disabled={launching}
            className="btn-primary h-11 px-5 text-xs font-black uppercase tracking-widest"
          >
            {launching ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Rocket className="w-4 h-4 mr-2" />}
            Launch Charlie
          </button>
          <button
            onClick={handleCadence}
            disabled={cadencing}
            className="btn-secondary h-11 px-5 text-xs font-black uppercase tracking-widest"
            title="Send AI follow-ups to any thread overdue for one"
          >
            {cadencing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
            Run Follow-ups
          </button>
          <button
            onClick={handleTestMode}
            disabled={testing}
            className="btn-secondary h-11 px-5 text-xs font-black uppercase tracking-widest"
            title="Route all email-less creators to your own Gmail via + aliases — for testing bulk send"
          >
            {testing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FlaskConical className="w-4 h-4 mr-2" />}
            Test Mode
          </button>
          <AddCreatorsDialog campaignId={campaign.id} onAdded={onDealsAdded} />
        </div>
      </div>

      <PortalLinksPanel
        rows={deals.map(d => ({
          dealId: d.id,
          handle: d.influencers?.handle ?? '—',
          email: d.influencers?.contact_info ?? null,
          portalToken: d.portal_token,
          status: d.status,
        }))}
      />

      <div className="overflow-x-auto pb-6">
        <div className="flex gap-5 min-w-max">
          {COLUMNS.map(col => {
            const items = grouped.get(col.status) ?? [];
            return (
              <div
                key={col.status}
                onDragOver={e => e.preventDefault()}
                onDrop={() => handleDrop(col.status)}
                className="w-[280px] flex-shrink-0 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-3 min-h-[400px]"
              >
                <div className={cn('px-3 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest flex items-center justify-between', col.tone)}>
                  <span>{col.label}</span>
                  <span className="bg-white/70 px-2 py-0.5 rounded-full text-[10px]">{items.length}</span>
                </div>

                <div className="space-y-3">
                  {items.map(deal => {
                    const inf = deal.influencers;
                    const thread = deal.email_threads?.[0];
                    return (
                      <button
                        key={deal.id}
                        draggable
                        onDragStart={() => setDragging(deal.id)}
                        onDragEnd={() => setDragging(null)}
                        onClick={() => setSelected(deal)}
                        className={cn(
                          'w-full text-left p-4 rounded-xl bg-white border border-[#E2E8F0] shadow-sm hover:shadow-premium hover:border-[#5E6AD2]/30 transition-all space-y-3',
                          dragging === deal.id && 'opacity-40'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center flex-shrink-0">
                              <Camera className="w-4 h-4 text-[#94A3B8]" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#0F172A] truncate">@{inf?.handle ?? '—'}</p>
                              <p className="text-[10px] font-black text-[#94A3B8] uppercase tracking-widest">
                                {inf?.followers ? `${(inf.followers / 1000).toFixed(1)}k` : '—'}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            {inf?.contact_info ? (
                              <span title={inf.contact_info} className="text-emerald-600 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full flex items-center">
                                <Mail className="w-3 h-3" />
                              </span>
                            ) : (
                              <span title="No email — Charlie can't contact" className="text-rose-500 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-full flex items-center">
                                <MailX className="w-3 h-3" />
                              </span>
                            )}
                            {deal.agreed_rate_usd != null && (
                              <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                ${deal.agreed_rate_usd}
                              </span>
                            )}
                          </div>
                        </div>

                        {thread && (
                          <div className="flex items-center gap-2 text-[10px] font-bold text-[#64748B]">
                            <span className={cn('w-1.5 h-1.5 rounded-full', thread.last_message_direction === 'IN' ? 'bg-emerald-500' : 'bg-sky-400')} />
                            {thread.last_message_at ? new Date(thread.last_message_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : 'No reply'}
                            {thread.followup_count > 0 && <span className="ml-auto">F/U {thread.followup_count}</span>}
                          </div>
                        )}

                        {deal.last_submission_verdict && (() => {
                          const v = deal.last_submission_verdict;
                          const cfg =
                            v === 'APPROVE' ? { Icon: CheckCircle2,    cls: 'text-emerald-700 bg-emerald-50 border-emerald-200', label: 'AI Approved' } :
                            v === 'REJECT'  ? { Icon: XCircle,         cls: 'text-rose-700 bg-rose-50 border-rose-200',         label: 'AI Rejected' } :
                                              { Icon: AlertTriangle,   cls: 'text-amber-700 bg-amber-50 border-amber-200',      label: 'AI Review' };
                          const Icon = cfg.Icon;
                          return (
                            <div className={cn('flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-full border', cfg.cls)}>
                              <Icon className="w-3 h-3" />
                              <span>{cfg.label}</span>
                              {deal.last_submission_at && (
                                <span className="ml-auto opacity-60 normal-case">
                                  {new Date(deal.last_submission_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </button>
                    );
                  })}
                  {items.length === 0 && (
                    <p className="text-[10px] font-bold text-[#94A3B8] text-center py-6 italic">
                      Drop creators here
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <CreatorDealDrawer
        deal={selected as any}
        open={!!selected}
        onClose={() => setSelected(null)}
        onChanged={(updated) => {
          setDeals(prev => prev.map(d => d.id === updated.id ? ({ ...d, ...updated } as DealWithJoins) : d));
          setSelected(s => s && s.id === updated.id ? ({ ...s, ...updated } as DealWithJoins) : s);
        }}
      />
    </div>
  );
}
