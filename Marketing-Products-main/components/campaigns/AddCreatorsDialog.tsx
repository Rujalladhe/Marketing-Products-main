'use client';

import { useEffect, useState } from 'react';
import { Plus, Loader2, Users, Check } from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Influencer {
  id: string;
  handle: string;
  followers: number | null;
  contact_info: string | null;
  notes: string | null;
}

export function AddCreatorsDialog({
  campaignId,
  onAdded,
}: {
  campaignId: string;
  onAdded: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    const supabase = createClient();
    supabase
      .from('influencers')
      .select('id, handle, followers, contact_info, notes')
      .order('followers', { ascending: false })
      .limit(100)
      .then(({ data }) => {
        setInfluencers(data ?? []);
        setLoading(false);
      });
  }, [open]);

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleAdd = async () => {
    if (selected.size === 0) return toast.error('Pick at least one creator');
    setSaving(true);
    const res = await fetch(`/api/campaigns/${campaignId}/add-creators`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ influencer_ids: Array.from(selected) }),
    });
    setSaving(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      return toast.error(j.error ?? 'Failed to add creators');
    }
    const j = await res.json();
    toast.success(`Added ${j.inserted} creator${j.inserted === 1 ? '' : 's'}`);
    setOpen(false);
    setSelected(new Set());
    onAdded();
  };

  const filtered = influencers.filter(i =>
    !query || i.handle.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="btn-primary h-11 px-6 text-xs font-black uppercase tracking-widest">
          <Plus className="w-4 h-4 mr-2" /> Add Creators
        </button>
      </DialogTrigger>
      <DialogContent className="bg-white border-[#E2E8F0] shadow-lifted rounded-[24px] p-8 max-w-2xl">
        <DialogHeader className="mb-4">
          <DialogTitle className="flex items-center gap-3 text-xl font-bold text-[#0F172A]">
            <div className="w-10 h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center">
              <Users className="w-5 h-5 text-[#5E6AD2]" />
            </div>
            Add Creators to Campaign
          </DialogTitle>
        </DialogHeader>

        <input
          placeholder="Search by handle…"
          value={query}
          onChange={e => setQuery(e.target.value)}
          className="w-full h-11 mb-4"
        />

        <div className="max-h-[420px] overflow-y-auto border border-[#E2E8F0] rounded-xl divide-y">
          {loading ? (
            <div className="py-12 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-[#5E6AD2]" /></div>
          ) : filtered.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#94A3B8] italic">
              No creators yet. Run Discovery first.
            </p>
          ) : filtered.map(inf => {
            const isSelected = selected.has(inf.id);
            return (
              <button
                key={inf.id}
                onClick={() => toggle(inf.id)}
                className={cn(
                  'w-full px-4 py-3 flex items-center gap-3 hover:bg-[#F8FAFC] transition-colors text-left',
                  isSelected && 'bg-[#5E6AD2]/5'
                )}
              >
                <div className={cn(
                  'w-5 h-5 rounded border flex items-center justify-center flex-shrink-0',
                  isSelected ? 'bg-[#5E6AD2] border-[#5E6AD2]' : 'border-[#E2E8F0] bg-white'
                )}>
                  {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-[#0F172A] text-sm">@{inf.handle}</p>
                  <p className="text-[10px] font-black text-[#94A3B8] uppercase tracking-widest">
                    {inf.followers ? `${(inf.followers / 1000).toFixed(1)}k` : '—'}
                    {inf.contact_info && ` · ${inf.contact_info}`}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex gap-3 pt-6">
          <button
            onClick={() => setOpen(false)}
            className="flex-1 btn-secondary h-11 text-xs font-black uppercase tracking-widest"
          >
            Cancel
          </button>
          <button
            onClick={handleAdd}
            disabled={saving || selected.size === 0}
            className="flex-1 btn-primary h-11 text-xs font-black uppercase tracking-widest"
          >
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
            Add {selected.size > 0 ? `${selected.size} ` : ''}to Pipeline
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
