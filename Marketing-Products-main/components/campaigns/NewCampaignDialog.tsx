'use client';

import { useState } from 'react';
import { Plus, Loader2, Megaphone } from 'lucide-react';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

interface Product { id: string; name: string }

export function NewCampaignDialog({ products }: { products: Product[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [type, setType] = useState<'PAID' | 'GIFTING'>('PAID');
  const [budget, setBudget] = useState(1000);
  const [target, setTarget] = useState(10);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return toast.error('Campaign name required');
    setLoading(true);

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { toast.error('Not signed in'); return; }

      const { data, error } = await supabase.from('campaigns').insert({
        user_id: user.id,
        product_id: productId || null,
        name,
        type,
        budget_usd: budget,
        target_creator_count: target,
        status: 'DRAFT',
      }).select('id').single();

      if (error) { toast.error(error.message); return; }

      toast.success(`Campaign "${name}" created`);
      setOpen(false);
      router.push(`/campaigns/pipeline/${data!.id}`);
      router.refresh();
    } catch {
      toast.error('Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="btn-primary h-11 px-6 text-xs font-black uppercase tracking-widest shadow-premium">
          <Plus className="w-4 h-4 mr-2" /> New Campaign
        </button>
      </DialogTrigger>
      <DialogContent className="bg-white border-[#E2E8F0] shadow-lifted rounded-[24px] p-10 max-w-lg">
        <DialogHeader className="mb-6">
          <DialogTitle className="flex items-center gap-3 text-xl font-bold text-[#0F172A]">
            <div className="w-10 h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center">
              <Megaphone className="w-5 h-5 text-[#5E6AD2]" />
            </div>
            New Campaign
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-3">
            <Label className="label-meta text-[#0F172A]">Campaign Name *</Label>
            <input
              placeholder="Summer Launch — Coffee Creators"
              value={name}
              onChange={e => setName(e.target.value)}
              required
              className="w-full h-12"
            />
          </div>

          <div className="space-y-3">
            <Label className="label-meta text-[#0F172A]">Product</Label>
            <select
              value={productId}
              onChange={e => setProductId(e.target.value)}
              className="w-full h-12 px-3 border rounded-md bg-white"
            >
              <option value="">— None —</option>
              {products.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-3">
              <Label className="label-meta text-[#0F172A]">Type</Label>
              <select
                value={type}
                onChange={e => setType(e.target.value as 'PAID' | 'GIFTING')}
                className="w-full h-12 px-3 border rounded-md bg-white"
              >
                <option value="PAID">Paid</option>
                <option value="GIFTING">Gifting</option>
              </select>
            </div>
            <div className="space-y-3">
              <Label className="label-meta text-[#0F172A]">Target Creators</Label>
              <input
                type="number"
                min={1}
                value={target}
                onChange={e => setTarget(parseInt(e.target.value) || 1)}
                className="w-full h-12"
              />
            </div>
          </div>

          <div className="space-y-3">
            <Label className="label-meta text-[#0F172A]">Total Budget (USD)</Label>
            <input
              type="number"
              min={0}
              value={budget}
              onChange={e => setBudget(parseFloat(e.target.value) || 0)}
              className="w-full h-12"
            />
          </div>

          <div className="flex gap-4 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 btn-secondary h-12 text-xs font-black uppercase tracking-widest"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 btn-primary h-12 text-xs font-black uppercase tracking-widest shadow-premium"
            >
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : 'Create Campaign'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
