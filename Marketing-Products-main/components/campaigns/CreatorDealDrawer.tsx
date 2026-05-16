'use client';

import { useEffect, useState } from 'react';
import { X, Mail, MailSearch, Send, ExternalLink, Loader2, Link2, FileCheck, CheckCircle2, XCircle, AlertTriangle, Image as ImageIcon } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { CREATOR_DEAL_STATUSES, type CreatorDealStatus } from '@/types';

interface Deal {
  id: string;
  status: CreatorDealStatus;
  agreed_rate_usd: number | null;
  revenue_attributed_usd: number;
  discount_code: string | null;
  utm_link: string | null;
  influencer_id?: string;
  portal_token?: string | null;
  briefed_at?: string | null;
  content_due_at?: string | null;
  influencers: {
    id: string;
    handle: string;
    followers: number | null;
    contact_info: string | null;
    notes: string | null;
  } | null;
}

interface Message {
  id: string;
  direction: 'IN' | 'OUT';
  from_addr: string;
  to_addr: string;
  subject: string | null;
  body_text: string | null;
  sent_at: string | null;
  received_at: string | null;
}

type Verdict = 'APPROVE' | 'REVIEW' | 'REJECT';

interface Submission {
  id: string;
  image_url: string;
  verdict: Verdict;
  ad_readiness_score: number | null;
  image_quality_score: number | null;
  unsafe_flagged: boolean;
  rejection_reasons: string[] | null;
  moderation_result: Record<string, unknown> | null;
  created_at: string;
}

export function CreatorDealDrawer({
  deal,
  open,
  onClose,
  onChanged,
}: {
  deal: Deal | null;
  open: boolean;
  onClose: () => void;
  onChanged: (deal: Partial<Deal> & { id: string }) => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);
  const [composing, setComposing] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [findingEmail, setFindingEmail] = useState(false);
  const [emailDraft, setEmailDraft] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  useEffect(() => {
    if (!open || !deal) return;
    setLoading(true);
    fetch(`/api/creator-deals/${deal.id}/thread`)
      .then(r => r.json())
      .then(j => setMessages(j.messages ?? []))
      .catch(() => setMessages([]))
      .finally(() => setLoading(false));

    fetch(`/api/creator-deals/${deal.id}/submissions`)
      .then(r => r.json())
      .then(j => setSubmissions(j.submissions ?? []))
      .catch(() => setSubmissions([]));
  }, [open, deal]);

  if (!deal) return null;

  const handleStatus = async (status: CreatorDealStatus) => {
    const res = await fetch(`/api/creator-deals/${deal.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) return toast.error('Failed to update status');
    onChanged({ id: deal.id, status });
    toast.success(`Status → ${status}`);
  };

  const handleSaveManualEmail = async () => {
    const infId = deal.influencers?.id;
    if (!infId) return;
    const value = emailDraft.trim();
    if (!value) return;
    setSavingEmail(true);
    try {
      const res = await fetch(`/api/influencers/${infId}/email`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: value }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed');
      toast.success('Email saved');
      if (deal.influencers) deal.influencers.contact_info = json.email;
      setEmailDraft('');
      onChanged({ id: deal.id });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSavingEmail(false);
    }
  };

  const handleFindEmail = async () => {
    const infId = deal.influencers?.id;
    if (!infId) return;
    setFindingEmail(true);
    try {
      const res = await fetch(`/api/influencers/${infId}/find-email`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed');
      if (json.found) {
        toast.success(`Found via ${json.source}: ${json.email}`);
        onChanged({ id: deal.id });
        // Optimistically update local state so the email shows immediately
        if (deal.influencers) deal.influencers.contact_info = json.email;
      } else {
        toast.message(json.message ?? 'No public email found — try DM.');
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setFindingEmail(false);
    }
  };

  const handleSend = async () => {
    if (!subject.trim() || !body.trim()) return toast.error('Subject & body required');
    setSending(true);
    const res = await fetch(`/api/creator-deals/${deal.id}/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject, body }),
    });
    setSending(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      return toast.error(j.error ?? 'Failed to send');
    }
    const j = await res.json();
    setMessages(prev => [...prev, j.message]);
    setSubject(''); setBody(''); setComposing(false);
    onChanged({ id: deal.id, status: 'CONTACTED' });
    toast.success('Logged outbound email');
  };

  return (
    <>
      <div
        onClick={onClose}
        className={cn(
          'fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity',
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
      />
      <aside
        className={cn(
          'fixed top-0 right-0 bottom-0 w-full max-w-xl bg-white border-l border-[#E2E8F0] shadow-2xl z-50 transition-transform overflow-y-auto',
          open ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        <div className="p-8 space-y-8">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.2em] text-[#94A3B8]">Creator Deal</p>
              <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight mt-1">
                @{deal.influencers?.handle ?? '—'}
              </h2>
              <p className="text-xs font-bold text-[#64748B] mt-1">
                {deal.influencers?.followers ? `${(deal.influencers.followers / 1000).toFixed(1)}k followers` : 'Followers unknown'}
              </p>
              <div className="mt-3 flex items-center gap-2 flex-wrap">
                {deal.influencers?.contact_info ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                    <Mail className="w-3 h-3" />
                    {deal.influencers.contact_info}
                  </span>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">
                      No public email
                    </span>
                    <button
                      onClick={handleFindEmail}
                      disabled={findingEmail}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5E6AD2] bg-[#5E6AD2]/10 border border-[#5E6AD2]/20 hover:bg-[#5E6AD2]/20 px-2.5 py-1 rounded-full transition-colors"
                    >
                      {findingEmail ? <Loader2 className="w-3 h-3 animate-spin" /> : <MailSearch className="w-3 h-3" />}
                      {findingEmail ? 'Searching link-in-bio…' : 'Find Email'}
                    </button>
                    <a
                      href={`https://instagram.com/${deal.influencers?.handle ?? ''}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#64748B] bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] px-2.5 py-1 rounded-full"
                    >
                      DM on IG <ExternalLink className="w-3 h-3" />
                    </a>
                  </>
                )}
              </div>

              {!deal.influencers?.contact_info && (
                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="email"
                    value={emailDraft}
                    onChange={e => setEmailDraft(e.target.value)}
                    placeholder="Or paste email manually: name@brand.com"
                    className="flex-1 h-9 px-3 text-xs border border-[#E2E8F0] rounded-md bg-white"
                  />
                  <button
                    onClick={handleSaveManualEmail}
                    disabled={savingEmail || !emailDraft.trim()}
                    className="h-9 px-3 text-[10px] font-black uppercase tracking-widest bg-[#0F172A] text-white rounded-md hover:bg-[#1E293B] disabled:opacity-50"
                  >
                    {savingEmail ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Save'}
                  </button>
                </div>
              )}

              {deal.portal_token && (
                <div className="mt-3 flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 rounded-full">
                    <Link2 className="w-3 h-3" />
                    Negotiation portal
                  </span>
                  <button
                    onClick={() => {
                      const url = `${window.location.origin}/portal/${deal.portal_token}`;
                      void navigator.clipboard.writeText(url);
                      toast.success('Portal link copied');
                    }}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5E6AD2] bg-[#5E6AD2]/10 border border-[#5E6AD2]/20 hover:bg-[#5E6AD2]/20 px-2.5 py-1 rounded-full"
                  >
                    Copy link
                  </button>
                  <a
                    href={`/portal/${deal.portal_token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#64748B] bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] px-2.5 py-1 rounded-full"
                  >
                    Preview as creator <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-[#F8FAFC] text-[#64748B]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-[#94A3B8]">Status</p>
            <div className="flex flex-wrap gap-2">
              {CREATOR_DEAL_STATUSES.map(s => (
                <button
                  key={s}
                  onClick={() => handleStatus(s)}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all',
                    deal.status === s
                      ? 'bg-[#5E6AD2] text-white border-[#5E6AD2]'
                      : 'bg-white text-[#64748B] border-[#E2E8F0] hover:border-[#5E6AD2]/40'
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
              <p className="text-[9px] font-black uppercase tracking-widest text-[#94A3B8]">Rate</p>
              <p className="text-lg font-bold text-[#0F172A] mt-1">
                {deal.agreed_rate_usd != null ? `$${deal.agreed_rate_usd}` : '—'}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
              <p className="text-[9px] font-black uppercase tracking-widest text-[#94A3B8]">Revenue</p>
              <p className="text-lg font-bold text-[#0F172A] mt-1">${deal.revenue_attributed_usd}</p>
            </div>
            <div className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
              <p className="text-[9px] font-black uppercase tracking-widest text-[#94A3B8]">Code</p>
              <p className="text-sm font-bold text-[#0F172A] mt-1 truncate">{deal.discount_code ?? '—'}</p>
            </div>
          </div>

          {deal.briefed_at && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3">
              <FileCheck className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-black uppercase tracking-widest text-emerald-700">Brief sent</p>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Charlie emailed the full brief on {new Date(deal.briefed_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}.
                  {deal.content_due_at && (
                    <> Content due <strong>{new Date(deal.content_due_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</strong>.</>
                  )}
                </p>
              </div>
            </div>
          )}

          {deal.utm_link && (
            <a href={deal.utm_link} target="_blank" rel="noreferrer" className="text-xs font-bold text-[#5E6AD2] hover:underline flex items-center gap-1">
              UTM link <ExternalLink className="w-3 h-3" />
            </a>
          )}

          {submissions.length > 0 && (() => {
            const latest = submissions[0];
            const cfg =
              latest.verdict === 'APPROVE' ? { Icon: CheckCircle2,  cls: 'text-emerald-700 bg-emerald-50 border-emerald-200', label: 'AI Approved' } :
              latest.verdict === 'REJECT'  ? { Icon: XCircle,       cls: 'text-rose-700 bg-rose-50 border-rose-200',         label: 'AI Rejected' } :
                                             { Icon: AlertTriangle, cls: 'text-amber-700 bg-amber-50 border-amber-200',      label: 'Needs Review' };
            const Icon = cfg.Icon;
            const reasons = latest.rejection_reasons ?? [];
            return (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black uppercase tracking-widest text-[#94A3B8]">Latest Submission</p>
                  <span className="text-[10px] text-[#94A3B8]">
                    {new Date(latest.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={latest.image_url} alt="submission" className="w-full max-h-[280px] object-contain bg-[#F8FAFC]" />
                  <div className="p-4 space-y-3">
                    <div className={cn('inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-widest', cfg.cls)}>
                      <Icon className="w-3.5 h-3.5" />
                      {cfg.label}
                    </div>
                    <div className="flex items-center gap-4 text-[11px] font-bold text-[#475569]">
                      {latest.ad_readiness_score != null && (
                        <span>Ad readiness <span className="text-[#0F172A]">{latest.ad_readiness_score}/10</span></span>
                      )}
                      {latest.image_quality_score != null && (
                        <span>Quality <span className="text-[#0F172A]">{latest.image_quality_score}/10</span></span>
                      )}
                      {latest.unsafe_flagged && (
                        <span className="text-rose-600 font-black">UNSAFE</span>
                      )}
                    </div>
                    {reasons.length > 0 && latest.verdict !== 'APPROVE' && (
                      <div className="text-[11px] text-[#475569] space-y-0.5">
                        <p className="font-black uppercase tracking-widest text-[10px] text-[#94A3B8]">Reasons</p>
                        <ul className="list-disc list-inside space-y-0.5">
                          {reasons.slice(0, 4).map((r, i) => <li key={i}>{r}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                {submissions.length > 1 && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#94A3B8]">
                      Earlier attempts ({submissions.length - 1}):
                    </span>
                    {submissions.slice(1, 6).map(s => {
                      const tone =
                        s.verdict === 'APPROVE' ? 'border-emerald-300 ring-emerald-200' :
                        s.verdict === 'REJECT'  ? 'border-rose-300 ring-rose-200' :
                                                  'border-amber-300 ring-amber-200';
                      return (
                        <a
                          key={s.id}
                          href={s.image_url}
                          target="_blank"
                          rel="noreferrer"
                          title={`${s.verdict} · ${new Date(s.created_at).toLocaleString()}`}
                          className={cn('w-10 h-10 rounded-lg overflow-hidden border-2 hover:ring-2', tone)}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={s.image_url} alt="" className="w-full h-full object-cover" />
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {submissions.length === 0 && deal.briefed_at && deal.portal_token && (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-4 flex items-start gap-3">
              <ImageIcon className="w-5 h-5 text-[#94A3B8] flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-black uppercase tracking-widest text-[#64748B]">Awaiting content</p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Brief sent. Creator hasn&apos;t uploaded anything yet — they have the link.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#94A3B8]">Email Thread</p>
              {!composing && (
                <button
                  onClick={() => {
                    setComposing(true);
                    setSubject(`Quick collab with @${deal.influencers?.handle ?? ''}`);
                  }}
                  className="btn-secondary h-9 px-3 text-[10px] font-black uppercase tracking-widest"
                >
                  <Mail className="w-3.5 h-3.5 mr-2" /> New Email
                </button>
              )}
            </div>

            {composing && (
              <div className="space-y-3 p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                <input
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full h-10 px-3 bg-white border rounded-md text-sm"
                />
                <textarea
                  value={body}
                  onChange={e => setBody(e.target.value)}
                  placeholder="Write your outreach…"
                  rows={6}
                  className="w-full p-3 bg-white border rounded-md text-sm"
                />
                <div className="flex gap-2">
                  <button onClick={() => { setComposing(false); }} className="btn-secondary h-10 px-4 text-xs font-black uppercase tracking-widest">
                    Cancel
                  </button>
                  <button onClick={handleSend} disabled={sending} className="btn-primary h-10 px-4 text-xs font-black uppercase tracking-widest">
                    {sending ? <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" /> : <Send className="w-3.5 h-3.5 mr-2" />} Send
                  </button>
                </div>
              </div>
            )}

            {loading ? (
              <div className="py-10 flex justify-center text-[#94A3B8]"><Loader2 className="w-5 h-5 animate-spin" /></div>
            ) : messages.length === 0 ? (
              <p className="text-xs italic text-[#94A3B8] py-6 text-center">No messages yet.</p>
            ) : (
              <div className="space-y-3">
                {messages.map(m => (
                  <div
                    key={m.id}
                    className={cn(
                      'p-4 rounded-xl border space-y-2',
                      m.direction === 'OUT'
                        ? 'bg-[#5E6AD2]/5 border-[#5E6AD2]/20 ml-8'
                        : 'bg-emerald-50 border-emerald-200 mr-8'
                    )}
                  >
                    <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#64748B]">
                      <span>{m.direction === 'OUT' ? 'Charlie' : (m.from_addr || 'Creator')}</span>
                      <span>{m.sent_at ?? m.received_at ? new Date(m.sent_at ?? m.received_at!).toLocaleString() : ''}</span>
                    </div>
                    <p className="text-sm font-bold text-[#0F172A]">{m.subject}</p>
                    <p className="text-sm text-[#334155] whitespace-pre-wrap">{m.body_text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
