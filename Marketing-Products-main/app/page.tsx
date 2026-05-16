import Link from 'next/link';
import { ArrowUpRight, Check, ChevronRight, Minus } from 'lucide-react';
import { PricingSection } from '@/components/pricing-section';

/* ─── tiny sub-components (server-safe) ─────────────────────────────────── */
function Dot({ color = 'bg-emerald-500' }: { color?: string }) {
  return <span className={`inline-block w-1.5 h-1.5 rounded-full ${color} mr-2`} />;
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#9CA3AF] flex items-center">
      <Dot />
      {children}
    </p>
  );
}

function TableCheck({ yes }: { yes: boolean }) {
  return yes ? (
    <div className="mx-auto w-6 h-6 rounded-full bg-[#111111] flex items-center justify-center">
      <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />
    </div>
  ) : (
    <div className="mx-auto w-6 h-6 rounded-full bg-[#F3F4F6] flex items-center justify-center">
      <Minus className="w-3 h-3 text-[#D1D5DB]" strokeWidth={2.5} />
    </div>
  );
}

/* ─── content data ───────────────────────────────────────────────────────── */
const BRANDS = ['Skin+Me', 'I·M·8', 'PEACHIES', 'Bloom & Wild', 'Gousto', 'Fussy', 'Granola', 'MANUAL'];

const STATS = [
  {
    value: '2,542',
    label: 'Creators sourced',
    quote: '"The experience has been so successful, we decided to transition our entire programme to Marketica."',
    author: 'Rebecca Renken',
    role: 'Head of Influencer, Wild',
  },
  {
    value: '4.5×',
    label: 'Increase in signups',
    quote: '"Working with Marketica felt like hiring an entire influencer marketing team — we supplied the brief, they executed a 360° campaign across hundreds of creators."',
    author: 'Freddie Scheckter',
    role: 'Chief of Staff, Skin+Me',
  },
  {
    value: '68%',
    label: 'Increase in CTR',
    quote: '"I\'m loving the ease of requesting campaigns — and the clean view of exactly what we have rights to is brilliant."',
    author: 'Yasmin MacDonnell',
    role: 'Marketing Manager, Bloom & Wild',
  },
];

const HOW_IT_WORKS = [
  {
    num: '01',
    tag: 'SOURCE',
    title: 'Build a vetted creator pool',
    desc: 'AI plus a human-grade algorithm surface the creators most likely to perform for your brand — by audience fit, engagement quality, and historical signal. Vetted shortlists in 24 hours, not weeks.',
    pill: 'Sourcing ↗',
    metric: { label: 'BRAND FIT', value: '94%', rows: [['Audience', 92], ['Engagement', 88], ['Brand fit', 96]] },
  },
  {
    num: '02',
    tag: 'ACTIVATE',
    title: 'Run them across the funnel',
    desc: 'Seeding, organic posts and affiliates running in parallel — building awareness, generating UGC and surfacing the creators worth investing in further.',
    pill: 'Outreach ↗',
    items: [
      { label: 'Seeding', sub: '122 creators · 87% post rate' },
      { label: 'Organic posts', sub: '38 live · 12 in review' },
      { label: 'Affiliate channel', sub: '420 active · 18% rev share' },
    ],
  },
  {
    num: '03',
    tag: 'AMPLIFY',
    title: 'Compound through paid',
    desc: 'Top-performing creators are whitelisted into ad-ready creative for Meta and TikTok. Ongoing optimisation against ROAS, with a renewing pipeline of fresh content.',
    pill: 'Creator Ads ↗',
    perf: [{ label: 'ROAS', value: '4.2×' }, { label: 'Active ads', value: '142' }, { label: 'Ad spend', value: '£47,500' }],
  },
];

const COMPARISON_ROWS = [
  { label: 'Does the work of 10+ people', tools: false, us: true, agencies: true },
  { label: 'Autonomous AI outreach agent', tools: false, us: true, agencies: false },
  { label: 'Monitors all creator content', tools: true, us: true, agencies: false },
  { label: 'Real-time attribution tracking', tools: true, us: true, agencies: false },
  { label: 'Built for your workflows', tools: false, us: true, agencies: false },
  { label: 'Full control over the programme', tools: true, us: true, agencies: false },
];

const SOLUTIONS = [
  {
    n: '01',
    tag: 'DTC BRANDS',
    title: 'Performance creator marketing for direct-to-consumer.',
    desc: 'Built for DTC brands scaling on Meta and TikTok — turn creators into a renewable, ad-ready creative engine.',
  },
  {
    n: '02',
    tag: 'E-COMMERCE',
    title: 'Educate, demo and convert through credible creators.',
    desc: 'For consumer hardware, apps and connected products — creators who can demo your product authentically and translate features into outcomes.',
  },
  {
    n: '03',
    tag: 'CONSUMER BRANDS',
    title: 'Mass-reach creator content built for shelf and search.',
    desc: 'For retail and fast-moving consumer goods — large-scale seeding, affiliate programmes and creator content that drives discovery and trial.',
  },
];

/* ─── page ───────────────────────────────────────────────────────────────── */
export default function LandingPage() {
  return (
    <div className="bg-[#FAFAF9] text-[#111111] selection:bg-[#111111]/10">

      {/* ── NAV ─────────────────────────────────────────────────────────── */}
      <nav className="fixed top-0 inset-x-0 z-50 bg-[#FAFAF9]/90 backdrop-blur-md border-b border-[#E5E7EB]/60">
        <div className="max-w-[1180px] mx-auto px-6 h-14 flex items-center justify-between">
          <span className="text-base font-bold tracking-tight">Marketica</span>

          <div className="hidden md:flex items-center gap-7 text-sm text-[#6B7280] font-medium">
            <a href="#features" className="hover:text-[#111111] transition-colors">Platform</a>
            <a href="#how-it-works" className="hover:text-[#111111] transition-colors">How it works</a>
            <a href="#pricing" className="hover:text-[#111111] transition-colors">Pricing</a>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-[#6B7280] hover:text-[#111111] transition-colors font-medium hidden sm:block">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="flex items-center gap-1.5 text-sm font-semibold bg-[#111111] text-white px-4 py-2 rounded-full hover:bg-[#2D2D2D] transition-colors"
            >
              Book a call <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </nav>

      {/* ── HERO ────────────────────────────────────────────────────────── */}
      <section className="relative w-full h-screen flex items-center justify-center px-6 overflow-hidden">
        {/* Video Background */}
        <video
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 w-full h-full object-cover z-0"
        >
          <source src="/hero-video.mp4" type="video/mp4" />
        </video>

        {/* Dark Overlay for Text Readability */}
        <div className="absolute inset-0 bg-black/50 z-5" />

        {/* Content */}
        <div className="relative z-10 max-w-[1180px] mx-auto px-6 text-center">
          <div
            className="inline-flex items-center gap-2 mb-10 animate-fade-in-up"
            style={{ animationDelay: '0ms' }}
          >
            <Badge>AI-Native Creator Marketing</Badge>
          </div>

          <h1
            className="text-[clamp(3rem,7vw,5.5rem)] font-black leading-[1.04] tracking-[-0.03em] mb-8 animate-fade-in-up text-white"
            style={{ animationDelay: '80ms' }}
          >
            The AI{' '}
            <em className="font-black italic not-italic" style={{ fontStyle: 'italic', color: '#FFFFFF' }}>
              creator&#8209;led
            </em>
            <br />
            <em className="font-black italic" style={{ fontStyle: 'italic', color: '#FFFFFF' }}>
              growth
            </em>{' '}
            partner for
            <br />
            consumer brands.
          </h1>

          <p
            className="text-[1.2rem] text-white/85 max-w-[580px] leading-relaxed mb-11 animate-fade-in-up"
            style={{ animationDelay: '160ms' }}
          >
            From sourcing to activation across seeding, organic and affiliates, to amplification through whitelisted ads — one team running all of it.
          </p>

          <div className="flex flex-wrap items-center gap-4 animate-fade-in-up" style={{ animationDelay: '240ms' }}>
            <Link
              href="/signup"
              className="flex items-center gap-2 bg-[#111111] text-white px-7 py-3.5 rounded-full text-sm font-semibold hover:bg-[#2D2D2D] transition-colors shadow-lg shadow-black/10"
            >
              Book a call <ArrowUpRight className="w-4 h-4" />
            </Link>
            <Link
              href="#features"
              className="flex items-center gap-2 text-sm font-semibold text-white/80 hover:text-white transition-colors"
            >
              See our work <span className="text-base tracking-tighter">———</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ── LOGOS / TRUSTED BY ──────────────────────────────────────────── */}
      <section className="py-10 border-t border-b border-[#E5E7EB] overflow-hidden">
        <p className="text-center text-[10px] font-bold uppercase tracking-[0.22em] text-[#BBBFC9] mb-7">
          Trusted by category-defining brands
        </p>
        <div className="flex gap-16 animate-marquee whitespace-nowrap">
          {[...BRANDS, ...BRANDS].map((b, i) => (
            <span key={i} className="font-bold text-sm tracking-tight text-[#C4C9D4] shrink-0">
              {b}
            </span>
          ))}
        </div>
      </section>

      {/* ── CREATOR CONTENT SHOWCASE ─────────────────────────────────────── */}
      <section id="features" className="py-24 px-6 max-w-[1180px] mx-auto">
        <Badge>Creator content we've delivered</Badge>
        <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { img: '/papier-1.png', label: 'PAPIER', sub: '@lifestyle.creator' },
            { img: '/group-157.png', label: 'FUSSY', sub: '@ecofriendly.life' },
            { img: '/group-159.png', label: 'GOUSTO', sub: '@foodie.daily' },
            { img: '/papier-2.png', label: 'PAPIER', sub: '@aesthetic.living' },
            { img: '/group-162.png', label: 'BIOMEL', sub: '@wellnessguru' },
            { img: '/group-156.png', label: 'BLOOM', sub: '@bouquet.story' },
          ].map((c, i) => (
            <div
              key={i}
              className="aspect-[9/16] rounded-2xl overflow-hidden flex flex-col justify-between hover:scale-[1.03] transition-transform duration-300 relative group"
              style={{
                backgroundImage: `url(${c.img})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              <div className="absolute inset-0 bg-gradient-to-b from-black/0 via-transparent to-black/40 group-hover:to-black/50 transition-all" />
              <div className="relative z-10 p-3">
                <div className="w-8 h-8 rounded-full bg-white/60 backdrop-blur-sm" />
              </div>
              <div className="relative z-10 p-3">
                <p className="text-[10px] font-black text-white/90 uppercase tracking-widest drop-shadow-md">{c.label}</p>
                <p className="text-[9px] text-white/70 mt-0.5 drop-shadow-md">{c.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── STATS + TESTIMONIALS ─────────────────────────────────────────── */}
      <section className="py-24 border-t border-[#E5E7EB] px-6">
        <div className="max-w-[1180px] mx-auto">
          <Badge>Voices from our partners</Badge>
          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-0 md:divide-x divide-[#E5E7EB]">
            {STATS.map((s, i) => (
              <div key={i} className="px-0 md:px-10 first:pl-0 last:pr-0 py-6 md:py-0">
                <p className="text-[3.5rem] font-black tracking-tight leading-none mb-2">{s.value}</p>
                <p className="text-xs font-bold uppercase tracking-widest text-[#9CA3AF] mb-6">{s.label}</p>
                <p className="text-sm text-[#374151] leading-relaxed mb-5 italic">
                  {s.quote}
                </p>
                <div>
                  <p className="text-sm font-semibold text-[#111111]">{s.author}</p>
                  <p className="text-xs text-[#9CA3AF]">{s.role}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Partner avatars row */}
          <div className="mt-12 pt-10 border-t border-[#E5E7EB] flex flex-wrap gap-3 items-center">
            {[
              { name: 'Rebecca Renken', role: 'Wild' },
              { name: 'Freddie Scheckter', role: 'Skin+Me' },
              { name: 'Yasmin MacDonnell', role: 'Bloom & Wild' },
            ].map((p) => (
              <div key={p.name} className="flex items-center gap-2.5 bg-white border border-[#E5E7EB] rounded-full px-4 py-2 hover:border-[#D1D5DB] transition-colors">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#5E6AD2]/20 to-[#38BDF8]/20 flex items-center justify-center text-[10px] font-bold text-[#5E6AD2]">
                  {p.name[0]}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#111111] leading-none">{p.name}</p>
                  <p className="text-[10px] text-[#9CA3AF]">{p.role}</p>
                </div>
                <span className="text-xs text-[#D1D5DB] ml-1">Read story</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-24 px-6 bg-white border-t border-[#E5E7EB]">
        <div className="max-w-[1180px] mx-auto">
          {/* section intro */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start mb-16">
            <div>
              <Badge>How it works</Badge>
              <h2 className="mt-5 text-[2.8rem] font-black leading-[1.08] tracking-tight">
                Your creator engine,{' '}
                <em className="italic font-black">managed end-to-end.</em>
              </h2>
            </div>
            <div className="lg:pt-10">
              <p className="text-[#6B7280] leading-relaxed text-lg">
                From sourcing to activation across seeding, organic and affiliates, to amplification through whitelisted ads — one team running all of it.
              </p>
              <Link
                href="/signup"
                className="mt-6 inline-flex items-center gap-2 bg-[#111111] text-white px-6 py-3 rounded-full text-sm font-semibold hover:bg-[#2D2D2D] transition-colors"
              >
                Build your creator engine <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* 3 steps */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {HOW_IT_WORKS.map((step, i) => (
              <div key={i} className="bg-[#FAFAF9] rounded-2xl p-7 border border-[#E5E7EB] hover:border-[#D1D5DB] hover:shadow-lg transition-all duration-300 flex flex-col gap-5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#9CA3AF]">{step.num} — {step.tag}</span>
                  <span className="text-xs border border-[#E5E7EB] rounded-full px-3 py-1 text-[#6B7280] hover:bg-white transition-colors cursor-pointer">
                    {step.pill}
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-black leading-snug mb-2">{step.title}</h3>
                  <p className="text-sm text-[#6B7280] leading-relaxed">{step.desc}</p>
                </div>

                {/* Step 1: brand fit metrics */}
                {step.metric && (
                  <div className="bg-white rounded-xl p-4 border border-[#E5E7EB] space-y-2">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-black text-[#9CA3AF] uppercase tracking-widest">{step.metric.label}</span>
                      <span className="text-lg font-black">{step.metric.value}</span>
                    </div>
                    {step.metric.rows.map(([label, val]) => (
                      <div key={label as string} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-[#6B7280]">{label}</span>
                          <span className="text-xs font-bold">{val}</span>
                        </div>
                        <div className="h-1.5 bg-[#F3F4F6] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#111111] rounded-full"
                            style={{ width: `${val}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Step 2: campaign status */}
                {step.items && (
                  <div className="space-y-2">
                    {step.items.map((it) => (
                      <div key={it.label} className="flex items-center justify-between bg-white rounded-xl px-4 py-3 border border-[#E5E7EB]">
                        <div>
                          <p className="text-xs font-semibold text-[#111111]">{it.label}</p>
                          <p className="text-[10px] text-[#9CA3AF]">{it.sub}</p>
                        </div>
                        <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full uppercase tracking-widest">LIVE</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Step 3: performance metrics */}
                {step.perf && (
                  <div className="bg-white rounded-xl p-4 border border-[#E5E7EB] space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black text-[#9CA3AF] uppercase tracking-widest">PERFORMANCE</span>
                      <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full uppercase">● LIVE</span>
                    </div>
                    {step.perf.map((p) => (
                      <div key={p.label} className="flex items-center justify-between">
                        <span className="text-xs text-[#6B7280]">{p.label}</span>
                        <span className="text-sm font-black">{p.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── COMPARISON TABLE ─────────────────────────────────────────────── */}
      <section className="py-24 px-6 border-t border-[#E5E7EB]">
        <div className="max-w-[1180px] mx-auto">
          <div className="max-w-[600px] mb-12">
            <Badge>A new category</Badge>
            <h2 className="mt-5 text-[2.8rem] font-black leading-[1.08] tracking-tight">
              Marketica vs <em className="italic">the past.</em>
            </h2>
            <p className="mt-4 text-[#6B7280] leading-relaxed">
              Brands have historically chosen between agencies — strategic but opaque — or software that shifts the operational burden internally. Marketica removes the trade-off, delivering agency-level execution through an AI-native operating model.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
            {/* Header */}
            <div className="grid grid-cols-[1fr_120px_140px_120px] border-b border-[#E5E7EB]">
              <div className="px-6 py-4" />
              <div className="px-4 py-4 text-center text-xs font-bold text-[#9CA3AF] uppercase tracking-widest border-l border-[#E5E7EB]">Software</div>
              <div className="px-4 py-4 text-center border-l border-[#5E6AD2]/20 bg-[#5E6AD2]/3">
                <span className="text-xs font-black text-[#5E6AD2] uppercase tracking-widest">Marketica</span>
              </div>
              <div className="px-4 py-4 text-center text-xs font-bold text-[#9CA3AF] uppercase tracking-widest border-l border-[#E5E7EB]">Agencies</div>
            </div>

            {COMPARISON_ROWS.map((row, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_120px_140px_120px] border-b border-[#F3F4F6] last:border-0 hover:bg-[#FAFAF9] transition-colors"
              >
                <div className="px-6 py-4 text-sm text-[#374151] font-medium">{row.label}</div>
                <div className="px-4 py-4 flex items-center justify-center border-l border-[#F3F4F6]">
                  <TableCheck yes={row.tools} />
                </div>
                <div className="px-4 py-4 flex items-center justify-center border-l border-[#5E6AD2]/10 bg-[#5E6AD2]/[0.02]">
                  <TableCheck yes={row.us} />
                </div>
                <div className="px-4 py-4 flex items-center justify-center border-l border-[#F3F4F6]">
                  <TableCheck yes={row.agencies} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SOLUTIONS ────────────────────────────────────────────────────── */}
      <section className="py-24 px-6 bg-white border-t border-[#E5E7EB]">
        <div className="max-w-[1180px] mx-auto">
          <div className="mb-12">
            <Badge>Solutions</Badge>
            <h2 className="mt-5 text-[2.8rem] font-black leading-[1.08] tracking-tight">
              Built for the brands{' '}
              <em className="italic">shaping commerce.</em>
            </h2>
            <p className="mt-4 text-[#6B7280] max-w-[480px] leading-relaxed">
              Every category has its own creator playbook. Marketica tunes the engine — sourcing, seeding, affiliate management, organic content and creator ads — to the way your industry wins.
            </p>
          </div>

          <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-2xl overflow-hidden">
            {SOLUTIONS.map((s, i) => (
              <div
                key={i}
                className="group grid grid-cols-[64px_1fr_auto] gap-6 items-center px-7 py-8 hover:bg-[#FAFAF9] transition-colors"
              >
                <span className="text-2xl font-black text-[#E5E7EB] group-hover:text-[#D1D5DB] transition-colors">{s.n}</span>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-[#9CA3AF] mb-2 flex items-center gap-1.5">
                    <span className="w-4 h-px bg-[#D1D5DB]" /> {s.tag}
                  </p>
                  <h3 className="text-lg font-black leading-snug mb-1">{s.title}</h3>
                  <p className="text-sm text-[#6B7280] leading-relaxed max-w-xl">{s.desc}</p>
                </div>
                <Link
                  href="/signup"
                  className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1.5 text-sm font-semibold text-[#111111] border border-[#E5E7EB] rounded-full px-4 py-2 hover:bg-[#F3F4F6]"
                >
                  See solution <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>

          <div className="mt-8 text-center">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 border border-[#E5E7EB] rounded-full px-7 py-3 text-sm font-semibold hover:bg-[#F3F4F6] transition-colors"
            >
              See all solutions <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* ── PROCESS TEAM SECTION ────────────────────────────────────────── */}
        <div className="mt-24 relative overflow-hidden rounded-[24px] h-96">
          <img
            src="/process-team.png"
            alt="Team automating AI influencer marketing"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* ── PRICING ──────────────────────────────────────────────────────── */}
      <div className="border-t border-[#E5E7EB]">
        <PricingSection />
      </div>

      {/* ── FOOTER / CTA ─────────────────────────────────────────────────── */}
      <footer className="bg-[#111111] text-white px-6 pt-20 pb-12">
        <div className="max-w-[1180px] mx-auto">
          {/* CTA */}
          <div className="mb-20">
            <h2 className="text-[clamp(2.5rem,5vw,4.5rem)] font-black leading-[1.05] tracking-tight mb-5">
              Let&apos;s build your
              <br />
              <em className="italic text-[#9CA3AF]">creator engine.</em>
            </h2>
            <a
              href="mailto:hello@marketica.ai"
              className="text-[#9CA3AF] hover:text-white transition-colors text-lg font-medium"
            >
              hello@marketica.ai
            </a>
          </div>

          {/* Footer grid */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-10 pt-12 border-t border-white/10">
            <div className="col-span-2 md:col-span-1">
              <p className="font-bold text-base mb-2">Marketica</p>
              <p className="text-xs text-[#6B7280] leading-relaxed max-w-[180px]">The AI creator-led growth partner for consumer brands.</p>
            </div>
            {[
              { title: 'SERVICES', links: ['Sourcing', 'Seeding', 'Affiliate Management', 'Organic Content', 'Creator Ads'] },
              { title: 'SOLUTIONS', links: ['DTC Brands', 'E-Commerce', 'Consumer Brands'] },
              { title: 'RESOURCES', links: ['Case Studies', 'Pricing'] },
              { title: 'COMPANY', links: ['Sign In', 'Get Started'] },
            ].map((col) => (
              <div key={col.title}>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#6B7280] mb-4">{col.title}</p>
                <ul className="space-y-2.5">
                  {col.links.map((l) => (
                    <li key={l}>
                      <Link href="/signup" className="text-sm text-[#9CA3AF] hover:text-white transition-colors">
                        {l}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-12 pt-6 border-t border-white/10 flex items-center justify-between text-[10px] text-[#4B5563]">
            <p>© 2026 Marketica. All rights reserved.</p>
            <p>marketica.ai</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
