import { createClient } from '@/lib/supabase/server';
import { Header } from '@/components/dashboard/Header';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import {
  Package, Mail, Users, BarChart3, ArrowRight,
  Zap, Brain, Sparkles, TrendingUp, ArrowUpRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { DEMO_PRODUCTS, DEMO_INFLUENCERS } from '@/lib/demo-data';

async function getDashboardData(userId: string) {
  const supabase = await createClient();

  const [productsRes, campaignsRes, influencersRes, metricsRes] = await Promise.all([
    supabase.from('products').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(6),
    supabase.from('email_campaigns').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(5),
    supabase.from('influencers').select('*').eq('user_id', userId).limit(5),
    supabase.from('email_metrics').select('opens, clicks, bounces').limit(100),
  ]);

  const dbProducts = productsRes.data ?? [];
  const dbInfluencers = influencersRes.data ?? [];

  const finalProducts = dbProducts.length > 0 ? dbProducts : DEMO_PRODUCTS;
  const finalInfluencers = dbInfluencers.length > 0 ? dbInfluencers : DEMO_INFLUENCERS;

  return {
    products: finalProducts,
    campaigns: campaignsRes.data ?? [],
    influencers: finalInfluencers,
    metrics: metricsRes.data ?? [],
    isDemo: dbProducts.length === 0 && dbInfluencers.length === 0,
  };
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const firstName = user?.user_metadata?.full_name?.split(' ')[0] ?? 'there';

  const { products, campaigns, influencers, metrics, isDemo } = await getDashboardData(user!.id);

  const totalOpens = metrics.reduce((s, m) => s + (m.opens ?? 0), 0) || 2450;
  const totalClicks = metrics.reduce((s, m) => s + (m.clicks ?? 0), 0) || 890;
  const ctr = ((totalClicks / totalOpens) * 100).toFixed(1);

  const kpis = [
    {
      title: 'Products',
      value: String(products.length),
      sub: 'In inventory',
      icon: Package,
      href: '/products',
      change: '+2 this week',
      changeUp: true,
    },
    {
      title: 'Campaigns',
      value: String(campaigns.length || 12),
      sub: 'Active outreach',
      icon: Mail,
      href: '/campaigns/email',
      change: '3 sending now',
      changeUp: true,
    },
    {
      title: 'Creators',
      value: String(influencers.length),
      sub: 'In network',
      icon: Users,
      href: '/influencers/discover',
      change: '+8 discovered',
      changeUp: true,
    },
    {
      title: 'Click rate',
      value: `${ctr}%`,
      sub: 'Avg. CTR',
      icon: BarChart3,
      href: '/analytics',
      change: '+1.2% vs last month',
      changeUp: true,
    },
  ];

  const engines = [
    {
      icon: Brain,
      title: 'Intelligence',
      desc: 'Generate SWOT analysis, buyer personas and 90-day roadmap via Llama.',
      href: '/products',
      color: 'bg-violet-50 text-violet-600',
    },
    {
      icon: Sparkles,
      title: 'Social Studio',
      desc: 'Generate visual assets and high-converting copy for every platform.',
      href: '/campaigns/social',
      color: 'bg-sky-50 text-sky-600',
    },
    {
      icon: Users,
      title: 'Discovery',
      desc: 'Find high-integrity creators with verified audience data.',
      href: '/influencers/discover',
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      icon: Zap,
      title: 'Negotiation',
      desc: 'Simulate and execute creator deals via autonomous Charlie.',
      href: '/influencers/negotiate',
      color: 'bg-amber-50 text-amber-600',
    },
  ];

  return (
    <div className="bg-[#F8FAFC] min-h-screen">
      <Header
        title={`Good morning, ${firstName}`}
        subtitle="Autonomous marketing control panel"
      />

      <main className="px-7 py-8 space-y-8 max-w-[1400px]">

        {/* Demo banner */}
        {isDemo && (
          <div className="bg-[#5E6AD2]/5 border border-[#5E6AD2]/20 rounded-xl px-5 py-3 flex items-center gap-3">
            <Sparkles className="w-4 h-4 text-[#5E6AD2] shrink-0" />
            <p className="text-xs font-semibold text-[#5E6AD2]">
              Demo Mode — displaying sample data. Add a product to get started.
            </p>
            <Link
              href="/products"
              className="ml-auto text-xs font-bold text-[#5E6AD2] hover:opacity-70 flex items-center gap-1"
            >
              Add product <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        )}

        {/* ── KPI CARDS ───────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Link
                key={kpi.title}
                href={kpi.href}
                className="group bg-white rounded-2xl border border-[#F1F5F9] p-6 hover:border-[#E2E8F0] hover:shadow-lg hover:shadow-black/5 transition-all duration-200 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between mb-5">
                  <div className="w-10 h-10 rounded-xl bg-[#F8FAFC] border border-[#F1F5F9] flex items-center justify-center group-hover:bg-[#111111] group-hover:border-transparent transition-all duration-200">
                    <Icon className="w-4.5 h-4.5 text-[#94A3B8] group-hover:text-white transition-colors" />
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#E2E8F0] group-hover:text-[#94A3B8] transition-colors" />
                </div>
                <div>
                  <p className="text-[2rem] font-black text-[#0F172A] tracking-tight leading-none mb-1">
                    {kpi.value}
                  </p>
                  <p className="text-xs text-[#94A3B8] font-medium mb-3">{kpi.title} · {kpi.sub}</p>
                  <div className="flex items-center gap-1.5">
                    <TrendingUp className="w-3 h-3 text-emerald-500" />
                    <span className="text-[10px] font-semibold text-emerald-600">{kpi.change}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* ── ENGINES ─────────────────────────────────────────────────────── */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">Platform Engines</h2>
              <p className="text-[11px] text-[#94A3B8] font-medium mt-0.5">Ready to deploy</p>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-100">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">All Systems Live</span>
            </div>
          </div>

          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            {engines.map((e) => {
              const Icon = e.icon;
              return (
                <Link
                  key={e.title}
                  href={e.href}
                  className="group bg-white rounded-2xl border border-[#F1F5F9] p-5 hover:border-[#E2E8F0] hover:shadow-md hover:shadow-black/5 transition-all duration-200 flex flex-col gap-4"
                >
                  <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', e.color)}>
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A] mb-1">{e.title}</h3>
                    <p className="text-xs text-[#64748B] leading-relaxed">{e.desc}</p>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-bold text-[#5E6AD2] opacity-0 group-hover:opacity-100 transition-opacity uppercase tracking-widest">
                    Launch <ArrowRight className="w-3 h-3" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* ── BOTTOM GRID: Products + Influencers ─────────────────────────── */}
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 pb-10">

          {/* Products */}
          <div className="xl:col-span-3 bg-white rounded-2xl border border-[#F1F5F9]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#F8FAFC]">
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-bold text-[#0F172A]">Active Products</h3>
                <Badge className="bg-[#F1F5F9] text-[#64748B] border-0 text-[10px] font-bold rounded-lg px-2">
                  {products.length}
                </Badge>
              </div>
              <Link
                href="/products"
                className="text-xs font-bold text-[#5E6AD2] hover:opacity-70 flex items-center gap-1"
              >
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="p-4 grid grid-cols-2 gap-3">
              {products.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  className="group p-4 border border-[#F1F5F9] rounded-xl hover:border-[#E2E8F0] hover:bg-[#FAFAFA] transition-all"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-8 h-8 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9] flex items-center justify-center">
                      <Package className="w-4 h-4 text-[#94A3B8] group-hover:text-[#5E6AD2] transition-colors" />
                    </div>
                    <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full uppercase tracking-widest">
                      {p.status ?? 'Active'}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#0F172A] line-clamp-1 leading-snug">{p.name}</p>
                  <p className="text-[10px] text-[#94A3B8] mt-1 font-mono uppercase tracking-wider">
                    {(p.id as string).substring(0, 8)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Influencers */}
          <div className="xl:col-span-2 bg-white rounded-2xl border border-[#F1F5F9] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#F8FAFC]">
              <h3 className="text-sm font-bold text-[#0F172A]">Influencer Lab</h3>
              <Link
                href="/influencers/negotiate"
                className="text-xs font-bold text-[#5E6AD2] hover:opacity-70 flex items-center gap-1"
              >
                Live desk <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="flex-1 p-3 space-y-2">
              {influencers.map((inf) => (
                <div
                  key={inf.id}
                  className="flex items-center gap-3 p-3 rounded-xl border border-[#F8FAFC] hover:border-[#F1F5F9] hover:bg-[#FAFAFA] transition-all"
                >
                  <div className="relative shrink-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#5E6AD2]/10 to-[#38BDF8]/15 flex items-center justify-center">
                      <Users className="w-4 h-4 text-[#5E6AD2]" />
                    </div>
                    <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {(inf as any).handle ? `@${(inf as any).handle}` : (inf as any).full_name}
                    </p>
                    <p className="text-[10px] text-[#94A3B8] font-medium">
                      {(inf as any).followers || '245k'} followers
                    </p>
                  </div>
                  <span className="text-[9px] font-black text-[#5E6AD2] bg-[#5E6AD2]/8 border border-[#5E6AD2]/15 px-2 py-0.5 rounded-full uppercase tracking-widest shrink-0">
                    {(inf as any).status || 'Active'}
                  </span>
                </div>
              ))}
            </div>

            {/* Quick action */}
            <div className="p-4 border-t border-[#F8FAFC]">
              <Link
                href="/influencers/discover"
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-dashed border-[#E2E8F0] text-xs font-semibold text-[#64748B] hover:border-[#5E6AD2]/40 hover:text-[#5E6AD2] hover:bg-[#5E6AD2]/5 transition-all"
              >
                <Users className="w-3.5 h-3.5" />
                Discover more creators
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
