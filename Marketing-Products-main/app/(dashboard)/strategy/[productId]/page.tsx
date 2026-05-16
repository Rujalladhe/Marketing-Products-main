'use client';

import { useEffect, useState, use } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Sparkles,
  Target,
  Sword,
  ChevronRight,
  Brain,
  Download,
  Share2,
  ArrowRight,
  Circle,
  Loader2,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface PageProps {
  params: Promise<{ productId: string }>;
}

export default function StrategyDetailPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const [product, setProduct] = useState<any>(null);
  const [data, setData] = useState<any>({
    strategy: null,
    usps: [],
    competitors: [],
    personas: []
  });
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    fetchData();
  }, [resolvedParams.productId]);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      const res = await fetch('/api/groq/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: resolvedParams.productId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Analysis failed');
      toast.success('AI audit complete — strategy generated.');
      await fetchData();
    } catch (err: any) {
      toast.error(err.message ?? 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const fetchData = async () => {
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { window.location.href = '/login'; return; }
      const { data: prod } = await supabase.from('products').select('*').eq('id', resolvedParams.productId).eq('user_id', user.id).single();
      if (!prod) return;
      setProduct(prod);

      const [strategy, usps, competitors, personas] = await Promise.all([
        supabase.from('marketing_strategies').select('*').eq('product_id', resolvedParams.productId).maybeSingle(),
        supabase.from('usps').select('*').eq('product_id', resolvedParams.productId),
        supabase.from('competitors').select('*').eq('product_id', resolvedParams.productId),
        supabase.from('buyer_personas').select('*').eq('product_id', resolvedParams.productId)
      ]);

      setData({
        strategy: strategy.data,
        usps: usps.data || [],
        competitors: competitors.data || [],
        personas: personas.data || []
      });
    } catch (err) {
      toast.error('Failed to load strategy details');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <StrategySkeleton />;

  const roadmap = data.strategy?.roadmap as any || {};

  return (
    <div className="min-h-screen bg-white pb-40">
      {/* 1. ENHANCED HEADER */}
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="max-w-7xl mx-auto px-6 py-16 flex justify-between items-start gap-12">
          <div className="flex-1 space-y-6">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-4xl font-black text-[#0F172A] tracking-tight">{product?.name}</h1>
              <div className="px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-black text-emerald-700 uppercase tracking-[0.2em]">
                ● Active
              </div>
            </div>
            <p className="text-base text-[#64748B] max-w-2xl leading-relaxed font-medium">
              AI-driven market intelligence. Complete competitive analysis, buyer personas, and 90-day strategic roadmap powered by Llama.
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button className="btn-secondary h-12 px-6 rounded-xl"><Share2 className="w-4 h-4" /></button>
            <button
              onClick={handleAnalyze}
              disabled={analyzing}
              className="btn-primary h-12 px-8 text-xs font-bold uppercase tracking-widest rounded-xl"
            >
              {analyzing ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Analyzing…</>
              ) : (
                <>{data.strategy ? 'Regenerate' : 'Generate'} Strategy <ArrowRight className="w-4 h-4 ml-2" /></>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* 2. NAVIGATION TABS */}
      <div className="max-w-7xl mx-auto px-6 mt-12">
        <Tabs defaultValue="insights" className="space-y-0">
          <TabsList className="bg-transparent h-14 border-b border-[#E2E8F0] w-full justify-start rounded-none p-0 flex gap-12">
            <TabsTrigger value="insights" className="tab-trigger-v3 text-sm font-black uppercase tracking-widest">Market Intel</TabsTrigger>
            <TabsTrigger value="matrix" className="tab-trigger-v3 text-sm font-black uppercase tracking-widest">Quadrants</TabsTrigger>
            <TabsTrigger value="roadmap" className="tab-trigger-v3 text-sm font-black uppercase tracking-widest">Roadmap</TabsTrigger>
          </TabsList>

          {/* INSIGHTS TAB */}
          <TabsContent value="insights" className="pt-16 space-y-20 outline-none pb-20">
            {/* VALUE PROPS - Robust Grid */}
            <section className="space-y-8">
              <h2 className="text-xl font-bold text-[#0F172A] uppercase tracking-widest">Unique Value Propositions</h2>
              {data.usps.length === 0 ? (
                <EmptyHint
                  icon={Sparkles}
                  title="No USPs yet"
                  body={data.strategy ? 'Regenerate the strategy to refresh USPs.' : 'Generate the strategy to surface your top three value pillars.'}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
                  {data.usps.slice(0, 3).map((usp: any, i: number) => (
                    <div key={i} className="dashboard-surface bg-white border-[#E2E8F0] p-8 space-y-6 hover:border-[#5E6AD2]/30 transition-all">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-[0.2em]">Pillar 0{i+1}</span>
                        <div className="w-8 h-8 rounded-lg bg-[#38BDF8]/10 border border-[#38BDF8]/20 flex items-center justify-center">
                          <Sparkles className="w-4 h-4 text-[#38BDF8]" />
                        </div>
                      </div>
                      <h3 className="text-lg font-bold text-[#0F172A] leading-snug">{usp.usp_text}</h3>
                      <div className="pt-4 space-y-2">
                        <div className="flex justify-between text-[10px] font-black uppercase text-[#64748B] tracking-widest">
                          <span>Strength</span>
                          <span>High Polarity</span>
                        </div>
                        <div className="confidence-pill h-2">
                          {[1, 2, 3, 4, 5].map(s => (
                            <div key={s} className={cn("confidence-segment", s <= 4 && "active")} />
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* PERSONA AVATAR GROUPS */}
            <section className="space-y-8 pt-4">
              <h2 className="text-xl font-bold text-[#0F172A] uppercase tracking-widest">Buyer Personas</h2>
              {data.personas.length === 0 ? (
                <EmptyHint
                  icon={Target}
                  title="No personas yet"
                  body={data.strategy ? 'Regenerate the strategy to refresh personas.' : 'Generate the strategy to map out your buyer archetypes.'}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
                  {data.personas.map((persona: any, i: number) => (
                    <div key={i} className="dashboard-surface bg-white border-[#E2E8F0] p-6 hover:border-[#5E6AD2]/30 transition-all">
                      <div className="flex items-center gap-4 mb-4">
                        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#5E6AD2]/20 to-[#38BDF8]/20 border border-[#5E6AD2]/30 flex items-center justify-center text-lg font-black text-[#5E6AD2]">
                          {persona.name?.charAt(0)}
                        </div>
                        <div>
                          <p className="text-base font-bold text-[#0F172A] tracking-tight">{persona.name}</p>
                          <p className="text-[10px] text-[#94A3B8] font-black uppercase tracking-[0.1em]">{persona.demographics?.age || '25-35'}</p>
                        </div>
                      </div>
                      <p className="text-sm text-[#64748B] leading-relaxed">{persona.psychographics?.goals || 'Growth-focused professional'}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </TabsContent>

          {/* QUADRANT TAB */}
          <TabsContent value="matrix" className="pt-12 space-y-12 outline-none pb-40">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 w-full items-start">
               {/* ─── SWOT ─────────────────────────────────── */}
               <div className="space-y-6">
                  <h2 className="text-xl font-bold text-[#0F172A] uppercase tracking-widest">SWOT Matrix</h2>
                  <div className="relative rounded-[24px] border border-[#E2E8F0] bg-[#F8FAFC] shadow-premium overflow-hidden">
                     <div className="grid grid-cols-2 grid-rows-2">
                        <SwotCell label="Strengths" color="emerald" border="right-bottom" items={['Model Precision', 'Clean Data Pipes', 'D2C Focus']} />
                        <SwotCell label="Weaknesses" color="amber" border="bottom" items={['New Profile', 'Manual Approval', 'Limited Channels']} />
                        <SwotCell label="Opportunities" color="sky" border="right" items={['Tier 2 expansion', 'Micro-influencers', 'ROI Analysis']} />
                        <SwotCell label="Threats" color="rose" border="" items={['Platform Updates', 'Meta Pricing', 'Market Clones']} />
                     </div>
                     {/* Center brain pill — perfectly centered over the grid crosshair */}
                     <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-[#5E6AD2] shadow-lifted flex items-center justify-center z-10 border-4 border-white">
                        <Brain className="w-6 h-6 text-white" />
                     </div>
                  </div>
               </div>

               {/* ─── Competitors ──────────────────────────── */}
               <div className="space-y-6">
                  <h2 className="text-xl font-bold text-[#0F172A] uppercase tracking-widest">Organic Market Rivals</h2>
                  <div className="rounded-[20px] border border-[#E2E8F0] bg-white overflow-hidden shadow-premium">
                     {data.competitors.length === 0 ? (
                        <div className="p-12 text-center bg-[#F8FAFC] space-y-3">
                           <div className="w-10 h-10 mx-auto rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center">
                              <Sword className="w-5 h-5 text-[#CBD5E1]" />
                           </div>
                           <p className="text-xs font-black text-[#94A3B8] uppercase tracking-widest">No rivals scanned yet</p>
                           <p className="text-xs text-[#94A3B8]">Generate the strategy to populate the competitor list.</p>
                        </div>
                     ) : (
                        data.competitors.map((comp: any, i: number) => (
                           <div key={i} className="flex items-center justify-between p-6 hover:bg-[#F8FAFC] transition-all border-b last:border-0 border-[#E2E8F0]">
                              <div className="flex items-center gap-5 min-w-0">
                                 <div className="w-10 h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shrink-0">
                                    <Sword className="w-5 h-5 text-[#94A3B8]" />
                                 </div>
                                 <div className="min-w-0">
                                    <p className="text-base font-bold text-[#0F172A] truncate">{comp.name}</p>
                                    <p className="text-[10px] text-[#64748B] uppercase tracking-widest font-black mt-1 truncate">{comp.positioning}</p>
                                 </div>
                              </div>
                              <ChevronRight className="w-5 h-5 text-[#CBD5E1] shrink-0 ml-3" />
                           </div>
                        ))
                     )}
                  </div>
               </div>
            </div>
          </TabsContent>

          {/* ROADMAP TAB */}
          <TabsContent value="roadmap" className="pt-16 pb-40 outline-none">
            <h2 className="text-xl font-bold text-[#0F172A] uppercase tracking-widest mb-12">90-Day Strategic Roadmap</h2>
            {!data.strategy ? (
               <EmptyHint
                  icon={ArrowRight}
                  title="No roadmap generated"
                  body="Generate the strategy above to unlock a 30/60/90-day execution plan."
               />
            ) : (
               <div className="relative px-6">
                  <div className="absolute top-8 left-12 right-12 h-[2px] bg-gradient-to-r from-[#E2E8F0] via-[#5E6AD2] to-[#E2E8F0]" />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative z-10">
                     <RoadmapNode day="30" title="Initialization" items={roadmap?.day30 || []} active />
                     <RoadmapNode day="60" title="Activation" items={roadmap?.day60 || []} />
                     <RoadmapNode day="90" title="Optimization" items={roadmap?.day90 || []} />
                  </div>
               </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <style jsx global>{`
        .tab-trigger-v3 {
          @apply relative h-full px-0 font-black text-[#94A3B8] transition-colors cursor-pointer duration-200;
        }
        .tab-trigger-v3:hover {
          @apply text-[#64748B];
        }
        .tab-trigger-v3[data-state="active"] {
          @apply text-[#0F172A];
        }
        .tab-trigger-v3[data-state="active"]::after {
          content: '';
          @apply absolute bottom-[-1px] left-0 right-0 h-[3px] bg-[#5E6AD2] rounded-t-sm;
        }
      `}</style>
    </div>
  );
}

const SWOT_COLOR = {
  emerald: { label: 'text-emerald-600', dot: 'fill-emerald-500' },
  amber:   { label: 'text-amber-600',   dot: 'fill-amber-500'   },
  sky:     { label: 'text-[#38BDF8]',   dot: 'fill-[#38BDF8]'   },
  rose:    { label: 'text-rose-600',    dot: 'fill-rose-500'    },
} as const;

function SwotCell({
  label,
  color,
  border,
  items,
}: {
  label: string;
  color: keyof typeof SWOT_COLOR;
  border: '' | 'right' | 'bottom' | 'right-bottom';
  items: string[];
}) {
  const c = SWOT_COLOR[color];
  const borderClass = cn(
    border.includes('right')  && 'border-r border-[#E2E8F0]',
    border.includes('bottom') && 'border-b border-[#E2E8F0]',
  );
  return (
    <div className={cn('p-8 min-h-[220px]', borderClass)}>
      <span className={cn('text-[10px] font-black uppercase tracking-widest', c.label)}>{label}</span>
      <ul className="mt-5 space-y-3">
        {items.map(item => (
          <li key={item} className="text-sm text-[#475569] flex gap-3 font-bold leading-snug">
            <Circle className={cn('w-1.5 h-1.5 mt-2 shrink-0', c.dot)} />
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyHint({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <div className="rounded-[20px] border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-12 text-center space-y-3">
      <div className="w-10 h-10 mx-auto rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center">
        <Icon className="w-5 h-5 text-[#CBD5E1]" />
      </div>
      <p className="text-xs font-black text-[#94A3B8] uppercase tracking-widest">{title}</p>
      <p className="text-sm text-[#94A3B8] max-w-sm mx-auto">{body}</p>
    </div>
  );
}

function RoadmapNode({ day, title, items, active }: any) {
  return (
    <div className="flex flex-col items-center text-center space-y-8">
       <div className={cn(
         "w-16 h-16 rounded-full border-2 flex items-center justify-center text-base font-black transition-all shadow-sm",
         active ? "bg-[#5E6AD2] border-[#5E6AD2] text-white shadow-lifted" : "bg-white border-[#E2E8F0] text-[#64748B]"
       )}>
          {day}d
       </div>
       <div className="space-y-6">
          <h4 className={cn("text-base font-bold uppercase tracking-widest", active ? "text-[#0F172A]" : "text-[#94A3B8]")}>{title}</h4>
          <div className="flex flex-col gap-2">
             {(items || []).slice(0, 3).map((item: string, i: number) => (
                <div key={i} className="px-4 py-2 bg-white border border-[#E2E8F0] text-[10px] text-[#0F172A] rounded-lg font-black uppercase tracking-wider hover:border-[#5E6AD2]/30 transition-all">
                   {item}
                </div>
             ))}
          </div>
       </div>
    </div>
  );
}

function StrategySkeleton() {
  return (
    <div className="bg-white min-h-screen">
       <div className="h-24 border-b border-[#E2E8F0] bg-[#F8FAFC]" />
       <div className="p-16 space-y-16">
          <div className="h-14 w-64 loader-shimmer rounded-xl" />
          <div className="grid grid-cols-3 gap-10 h-80">
             {[1, 2, 3].map(i => <div key={i} className="loader-shimmer rounded-[24px]" />)}
          </div>
       </div>
    </div>
  );
}
