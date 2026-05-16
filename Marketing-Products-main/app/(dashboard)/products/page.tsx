import { Header } from '@/components/dashboard/Header';
import { createClient } from '@/lib/supabase/server';
import {
  Package,
  ArrowRight,
  Globe,
  Clock,
  Sparkles,
  Sword,
  Users,
  Inbox,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import AddProductDialog from '@/components/products/AddProductDialog';
import { cn } from '@/lib/utils';
import { DEMO_PRODUCTS } from '@/lib/demo-data';

type Status = 'draft' | 'pending' | 'analyzed' | 'live';

const STATUS_STYLES: Record<Status, string> = {
  draft:    'bg-slate-50  text-slate-500  border-slate-200',
  pending:  'bg-amber-50  text-amber-600  border-amber-200',
  analyzed: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  live:     'bg-[#5E6AD2]/10 text-[#5E6AD2] border-[#5E6AD2]/20',
};

export default async function ProductsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: dbProducts } = await supabase
    .from('products')
    .select('*, usps(*), competitors(*), buyer_personas(*), marketing_strategies(*)')
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false });

  const products = (dbProducts && dbProducts.length > 0) ? dbProducts : DEMO_PRODUCTS;
  const isDemo = !dbProducts || dbProducts.length === 0;

  return (
    <div className="bg-white min-h-screen">
      <Header title="My Products" subtitle="Manage and analyze your products with AI" />

      <div className="max-w-7xl mx-auto px-8 py-12 space-y-10">
        {/* ─── Page header row ─────────────────────────────── */}
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#E2E8F0] pb-8">
          <div className="space-y-2">
            <h1 className="text-[#0F172A] text-3xl font-bold tracking-tight">
              Inventory Systems
            </h1>
            <p className="text-[#64748B] text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2">
              <span>{products.length} Active Vector{products.length === 1 ? '' : 's'}</span>
              {isDemo && (
                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-600 border border-amber-200 tracking-widest">
                  Demo Mode
                </span>
              )}
            </p>
          </div>
          <AddProductDialog />
        </div>

        {/* ─── Empty state (never hit while DEMO fallback exists, kept for safety) ─── */}
        {products.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-20 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-white border border-[#E2E8F0] flex items-center justify-center">
              <Inbox className="w-7 h-7 text-[#CBD5E1]" />
            </div>
            <p className="text-sm font-black text-[#94A3B8] uppercase tracking-widest">No products yet</p>
            <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
              Register your first inventory item to unlock AI-driven strategy, competitor scans, and persona modelling.
            </p>
          </div>
        ) : (
          /* ─── Product grid ─────────────────────────────── */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
            {products.map((product: any) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ProductCard({ product }: { product: any }) {
  const status = (product.status ?? 'draft') as Status;
  const statusClass = STATUS_STYLES[status] ?? STATUS_STYLES.draft;
  const analyzed = status === 'analyzed' || status === 'live';

  const uspsCount       = product.usps?.length        ?? product.uspsCount        ?? 0;
  const competitorCount = product.competitors?.length ?? product.competitorsCount ?? 0;
  const personaCount    = product.buyer_personas?.length ?? product.personasCount ?? 0;

  return (
    <div className="group dashboard-surface bg-white hover:bg-[#F8FAFC] p-7 flex flex-col gap-6 shadow-premium hover:shadow-lifted transition-all border-b-4 border-b-[#E2E8F0] hover:border-b-[#5E6AD2]">
      {/* Top: icon + status pill */}
      <div className="flex items-start justify-between">
        <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shadow-sm group-hover:bg-white transition-colors">
          <Package className="w-6 h-6 text-[#64748B] group-hover:text-[#5E6AD2]" />
        </div>
        <span className={cn(
          'px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-widest shadow-sm shrink-0',
          statusClass,
        )}>
          {status}
        </span>
      </div>

      {/* Title + description */}
      <div className="space-y-2 min-h-[68px]">
        <h3 className="text-lg font-bold text-[#0F172A] tracking-tight line-clamp-1">
          {product.name}
        </h3>
        <p className="text-sm text-[#64748B] font-medium leading-relaxed line-clamp-2">
          {product.description}
        </p>
      </div>

      {/* URL chip */}
      {product.url && (
        <a
          href={product.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-xs font-bold text-[#5E6AD2] hover:underline truncate"
        >
          <Globe className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{product.url.replace(/^https?:\/\//, '')}</span>
        </a>
      )}

      {/* Stats row */}
      {analyzed ? (
        <div className="grid grid-cols-3 gap-3">
          <Stat icon={Sparkles} value={uspsCount}      label="USPs"     color="#5E6AD2" />
          <Stat icon={Sword}    value={competitorCount} label="Rivals"   color="#38BDF8" />
          <Stat icon={Users}    value={personaCount}    label="Segments" color="#10B981" />
        </div>
      ) : (
        <div className="rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0] px-4 py-3 text-[10px] font-black text-[#94A3B8] uppercase tracking-widest text-center">
          Not analyzed yet — run an audit
        </div>
      )}

      {/* CTA */}
      <Link href={`/strategy/${product.id}`} className="block">
        <button className={cn(
          'w-full h-11 text-xs font-bold uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-2',
          analyzed ? 'btn-secondary' : 'btn-primary',
        )}>
          {analyzed ? 'Access Core Intel' : 'Launch AI Audit'}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </Link>

      {/* Footer meta */}
      <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between">
        <div className="flex items-center gap-2 text-[10px] font-black text-[#94A3B8] uppercase tracking-widest">
          <Clock className="w-3 h-3" />
          {new Date(product.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
        </div>
        <div className="flex items-center gap-1.5">
          <div className={cn(
            'w-1.5 h-1.5 rounded-full',
            analyzed ? 'bg-emerald-500' : 'bg-[#CBD5E1]',
          )} />
          <span className="text-[10px] font-black text-[#94A3B8] uppercase">
            {analyzed ? 'Sync complete' : 'Awaiting sync'}
          </span>
        </div>
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  value,
  label,
  color,
}: {
  icon: LucideIcon;
  value: number;
  label: string;
  color: string;
}) {
  return (
    <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] text-center shadow-sm flex flex-col items-center gap-1">
      <Icon className="w-3.5 h-3.5" style={{ color }} />
      <p className="text-base font-black" style={{ color }}>{value}</p>
      <p className="text-[9px] font-black text-[#94A3B8] uppercase tracking-tighter">{label}</p>
    </div>
  );
}
