import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { SubmitForm } from '@/components/submit/SubmitForm';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ token: string }>;
}

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

type Verdict = 'APPROVE' | 'REVIEW' | 'REJECT';

export default async function SubmitTokenPage({ params }: PageProps) {
  const { token } = await params;
  const supabase = adminClient();

  const { data: deal } = await supabase
    .from('creator_deals')
    .select(`
      id, status, last_submission_verdict, last_submission_at,
      influencers(handle),
      campaigns(name, products(name, description))
    `)
    .eq('portal_token', token)
    .single();

  if (!deal) notFound();

  const inf = (deal as unknown as { influencers: { handle: string } | null }).influencers;
  const camp = (deal as unknown as { campaigns: { name: string; products: { name: string; description: string | null } | null } | null }).campaigns;
  const product = camp?.products ?? null;
  const brand = product?.name || camp?.name || 'the brand';

  // Latest 5 submissions for inline history.
  const { data: submissions } = await supabase
    .from('content_submissions')
    .select('id, image_url, verdict, ad_readiness_score, image_quality_score, rejection_reasons, created_at')
    .eq('creator_deal_id', deal.id)
    .order('created_at', { ascending: false })
    .limit(5);

  const lastVerdict = (deal.last_submission_verdict as Verdict | null) ?? null;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="bg-white border-b border-[#E2E8F0] px-6 py-5">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-[#5E6AD2] flex items-center justify-center text-white font-bold">
              {brand.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-[10px] font-black text-[#94A3B8] uppercase tracking-[0.2em]">Content Submission</p>
              <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">{brand} × @{inf?.handle ?? 'you'}</h1>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-black text-[#94A3B8] uppercase tracking-[0.2em]">Deal status</p>
            <p className="text-sm font-bold text-[#0F172A]">{deal.status}</p>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-6 space-y-6">
        <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-3 shadow-sm">
          <p className="text-[10px] font-black text-[#5E6AD2] uppercase tracking-[0.2em]">The Brief</p>
          <h2 className="text-xl font-bold text-[#0F172A]">{product?.name ?? brand}</h2>
          {product?.description && (
            <p className="text-sm text-[#475569] leading-relaxed line-clamp-3">{product.description}</p>
          )}
          <p className="text-xs text-[#475569] pt-1">
            Upload the content you&apos;ve created for this collab. Our AI will review it instantly — if anything needs to change, you&apos;ll see exactly why and can resubmit.
          </p>
        </section>

        <SubmitForm token={token} previousVerdict={lastVerdict} />

        {submissions && submissions.length > 0 && (
          <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
            <p className="text-[10px] font-black text-[#94A3B8] uppercase tracking-[0.2em] mb-3">Previous submissions</p>
            <ul className="space-y-3">
              {submissions.map(s => {
                const v = s.verdict as Verdict;
                const tone =
                  v === 'APPROVE' ? 'text-emerald-700 bg-emerald-50 border-emerald-200' :
                  v === 'REJECT'  ? 'text-rose-700 bg-rose-50 border-rose-200' :
                                    'text-amber-700 bg-amber-50 border-amber-200';
                const reasons = (s.rejection_reasons as string[] | null) ?? [];
                return (
                  <li key={s.id} className="flex gap-3 items-start p-3 rounded-xl border border-[#E2E8F0]">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#F8FAFC] flex-shrink-0 border border-[#E2E8F0]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.image_url} alt="" className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${tone}`}>
                          {v}
                        </span>
                        <span className="text-[11px] text-[#94A3B8]">{new Date(s.created_at).toLocaleString()}</span>
                      </div>
                      {reasons.length > 0 && v !== 'APPROVE' && (
                        <p className="text-xs text-[#475569] mt-1 line-clamp-2">{reasons.join(' • ')}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>

      <footer className="text-center py-4 text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest">
        AI moderation by {brand}. A human reviews every flagged piece.
      </footer>
    </div>
  );
}
