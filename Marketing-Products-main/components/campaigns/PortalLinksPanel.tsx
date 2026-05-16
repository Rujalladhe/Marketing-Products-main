'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Copy, ExternalLink, Mail, MailX, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Row {
  dealId: string;
  handle: string;
  email: string | null;
  portalToken: string | null;
  status: string;
}

export function PortalLinksPanel({ rows }: { rows: Row[] }) {
  const [open, setOpen] = useState(false);
  const [appOrigin, setAppOrigin] = useState('');

  // Capture window.location once on first open (client-only)
  const handleToggle = () => {
    if (!appOrigin) setAppOrigin(window.location.origin);
    setOpen(o => !o);
  };

  const copy = (text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };

  const ready = rows.filter(r => r.portalToken).length;

  return (
    <div className="border border-[#E2E8F0] rounded-2xl bg-white shadow-sm overflow-hidden">
      <button
        onClick={handleToggle}
        className="w-full px-5 py-4 flex items-center justify-between hover:bg-[#F8FAFC] transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#5E6AD2]/10 border border-[#5E6AD2]/20 flex items-center justify-center">
            <ExternalLink className="w-4 h-4 text-[#5E6AD2]" />
          </div>
          <div className="text-left">
            <p className="text-sm font-bold text-[#0F172A]">Portal Links</p>
            <p className="text-[11px] font-bold text-[#64748B]">
              {ready}/{rows.length} creators have a unique negotiation URL ready
            </p>
          </div>
        </div>
        {open ? <ChevronUp className="w-5 h-5 text-[#94A3B8]" /> : <ChevronDown className="w-5 h-5 text-[#94A3B8]" />}
      </button>

      {open && (
        <div className="border-t border-[#E2E8F0] divide-y divide-[#E2E8F0]">
          {rows.length === 0 ? (
            <p className="px-5 py-6 text-sm italic text-[#94A3B8] text-center">
              No creators in this campaign yet. Run Auto-Source first.
            </p>
          ) : rows.map(r => {
            const url = r.portalToken ? `${appOrigin}/portal/${r.portalToken}` : null;
            return (
              <div key={r.dealId} className="px-5 py-3 grid grid-cols-[150px_1fr_auto] items-center gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <p className="text-sm font-bold text-[#0F172A] truncate">@{r.handle}</p>
                  {r.email ? (
                    <span title={r.email} className="text-emerald-600">
                      <Mail className="w-3.5 h-3.5" />
                    </span>
                  ) : (
                    <span title="No email" className="text-rose-500">
                      <MailX className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                <div className="min-w-0">
                  {url ? (
                    <code className="block text-[11px] font-mono text-[#475569] truncate bg-[#F8FAFC] border border-[#E2E8F0] rounded px-2 py-1.5">
                      {url}
                    </code>
                  ) : (
                    <span className="text-[11px] italic text-[#94A3B8]">No portal token yet — run migration 003</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className={cn(
                    'px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border',
                    r.status === 'SOURCED' ? 'bg-slate-50 border-slate-200 text-slate-600'
                      : r.status === 'CONTACTED' ? 'bg-sky-50 border-sky-200 text-sky-600'
                      : r.status === 'NEGOTIATING' ? 'bg-violet-50 border-violet-200 text-violet-600'
                      : r.status === 'AGREED' ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-500'
                  )}>
                    {r.status}
                  </span>
                  {url && (
                    <>
                      <button
                        onClick={() => copy(url, 'Link')}
                        className="h-8 px-2 text-[10px] font-black uppercase tracking-widest text-[#5E6AD2] bg-[#5E6AD2]/10 border border-[#5E6AD2]/20 rounded hover:bg-[#5E6AD2]/20"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="h-8 px-2 text-[10px] font-black uppercase tracking-widest text-[#64748B] bg-white border border-[#E2E8F0] rounded hover:bg-[#F8FAFC] inline-flex items-center"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {ready > 0 && (
            <div className="px-5 py-3 bg-[#F8FAFC] flex items-center justify-end">
              <button
                onClick={() => {
                  const text = rows
                    .filter(r => r.portalToken)
                    .map(r => `@${r.handle}\t${r.email ?? '—'}\t${appOrigin}/portal/${r.portalToken}`)
                    .join('\n');
                  copy(text, 'All links (TSV)');
                }}
                className="text-[10px] font-black uppercase tracking-widest text-[#0F172A] bg-white border border-[#E2E8F0] rounded px-3 h-8 hover:bg-white"
              >
                Copy all (handle / email / url)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
