import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { callGroqVision } from '@/lib/groq/client';
import { sendGoLiveForDeal } from '@/lib/charlie/send-go-live';
import { sendInvoiceForDeal } from '@/lib/charlie/send-invoice';

export const maxDuration = 60;

// Score-based verdict thresholds. We override the LLM's `overall_verdict` with
// these explicit rules so the decision is reproducible and tweakable.
const APPROVE_AD_READINESS = 7;
const APPROVE_IMAGE_QUALITY = 7;
const REVIEW_AD_READINESS = 5;
const REVIEW_IMAGE_QUALITY = 5;

type Verdict = 'APPROVE' | 'REVIEW' | 'REJECT';

function decideVerdict(result: ModerationResult): { verdict: Verdict; reasons: string[] } {
  const reasons: string[] = [];

  // Hard reject — unsafe content is non-negotiable regardless of scores.
  if (result.unsafe_content?.flagged) {
    return {
      verdict: 'REJECT',
      reasons: [
        ...(result.unsafe_content.reasons ?? []),
        ...(result.unsafe_content.categories?.length
          ? [`Flagged categories: ${result.unsafe_content.categories.join(', ')}`]
          : []),
      ],
    };
  }

  const ad = result.ad_readiness?.score ?? 0;
  const iq = result.image_quality?.score ?? 0;

  if (ad >= APPROVE_AD_READINESS && iq >= APPROVE_IMAGE_QUALITY) {
    return { verdict: 'APPROVE', reasons: [] };
  }

  if (ad < REVIEW_AD_READINESS) {
    reasons.push(`Ad readiness too low (${ad}/10 — need ${APPROVE_AD_READINESS}+ to approve).`);
  } else if (ad < APPROVE_AD_READINESS) {
    reasons.push(`Ad readiness borderline (${ad}/10 — need ${APPROVE_AD_READINESS}+ to approve).`);
  }

  if (iq < REVIEW_IMAGE_QUALITY) {
    reasons.push(`Image quality too low (${iq}/10 — need ${APPROVE_IMAGE_QUALITY}+ to approve).`);
  } else if (iq < APPROVE_IMAGE_QUALITY) {
    reasons.push(`Image quality borderline (${iq}/10 — need ${APPROVE_IMAGE_QUALITY}+ to approve).`);
  }

  reasons.push(...(result.ad_readiness?.issues ?? []));

  // Below review floor on either axis → reject. Otherwise → human review.
  if (ad < REVIEW_AD_READINESS || iq < REVIEW_IMAGE_QUALITY) {
    return { verdict: 'REJECT', reasons };
  }
  return { verdict: 'REVIEW', reasons };
}

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

const SYSTEM_PROMPT = `You are a content moderator reviewing influencer ad submissions for a D2C brand.
You analyze a single image and return STRICT JSON only — no prose, no markdown fences.
Be precise and conservative. If unsure, mark fields as empty/false rather than guessing.`;

function buildUserPrompt(productName: string, productDescription: string | null) {
  return `Context — The brand promoting the product:
- Product: ${productName}
${productDescription ? `- Description: ${productDescription}\n` : ''}
Analyze the attached image and return JSON with this exact shape:
{
  "unsafe_content": { "flagged": boolean, "categories": string[], "reasons": string[] },
  "visible_brands": string[],
  "products": string[],
  "extracted_text": string,
  "ad_readiness": { "score": number, "issues": string[], "suggestions": string[] },
  "image_quality": { "score": number, "resolution_ok": boolean, "lighting_ok": boolean, "focus_ok": boolean, "notes": string },
  "overall_verdict": "APPROVE" | "REVIEW" | "REJECT"
}

Scoring rules:
- ad_readiness.score: 0-10 (10 = polished, on-brand, ready to publish)
- image_quality.score: 0-10 (10 = professional quality)
- unsafe categories may include: nudity, violence, hate, drugs, weapons, gore, minors
- The image should ideally feature or relate to the product above. Penalize ad_readiness if the product/brand is completely absent.
- overall_verdict: REJECT if unsafe_content.flagged; APPROVE if both scores >= 7 and not flagged; otherwise REVIEW.`;
}

type ModerationResult = {
  unsafe_content: { flagged: boolean; categories: string[]; reasons: string[] };
  visible_brands: string[];
  products: string[];
  extracted_text: string;
  ad_readiness: { score: number; issues: string[]; suggestions: string[] };
  image_quality: {
    score: number;
    resolution_ok: boolean;
    lighting_ok: boolean;
    focus_ok: boolean;
    notes: string;
  };
  overall_verdict: 'APPROVE' | 'REVIEW' | 'REJECT';
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const { imageUrl } = await request.json();

    if (!imageUrl || typeof imageUrl !== 'string') {
      return NextResponse.json({ error: 'imageUrl required' }, { status: 400 });
    }

    const supabase = adminClient();

    const { data: deal } = await supabase
      .from('creator_deals')
      .select(`
        id, status,
        campaigns(name, products(name, description))
      `)
      .eq('portal_token', token)
      .single();

    if (!deal) {
      return NextResponse.json({ error: 'Invalid portal link' }, { status: 404 });
    }

    const camp = (deal as unknown as { campaigns: { name: string; products: { name: string; description: string | null } | null } | null }).campaigns;
    const product = camp?.products ?? null;
    const productName = product?.name ?? camp?.name ?? 'the brand';
    const productDescription = product?.description ?? null;

    const raw = await callGroqVision(
      SYSTEM_PROMPT,
      buildUserPrompt(productName, productDescription),
      imageUrl,
      { parseJson: true, maxTokens: 1500 }
    );

    let result: ModerationResult;
    try {
      result = JSON.parse(raw) as ModerationResult;
    } catch {
      console.error('[submit-content] invalid JSON from model:', raw);
      return NextResponse.json({ error: 'Model returned invalid JSON' }, { status: 502 });
    }

    // Override the model's verdict with explicit score-based rules so the
    // approve/reject decision is deterministic and tweakable.
    const { verdict, reasons: rejectionReasons } = decideVerdict(result);
    result.overall_verdict = verdict; // surface the final verdict in the response too

    // Persist submission row.
    const { data: inserted, error: insertErr } = await supabase
      .from('content_submissions')
      .insert({
        creator_deal_id: deal.id,
        image_url: imageUrl,
        verdict,
        moderation_result: result,
        ad_readiness_score: result.ad_readiness?.score ?? null,
        image_quality_score: result.image_quality?.score ?? null,
        unsafe_flagged: result.unsafe_content?.flagged ?? false,
        rejection_reasons: rejectionReasons,
      })
      .select('id')
      .single();

    if (insertErr) {
      console.error('[submit-content] insert failed', insertErr);
      return NextResponse.json({ error: 'Failed to record submission' }, { status: 500 });
    }

    // Update deal: stamp last verdict, advance status on APPROVE.
    const dealPatch: Record<string, unknown> = {
      last_submission_verdict: verdict,
      last_submission_at: new Date().toISOString(),
    };

    if (verdict === 'APPROVE') {
      // Append to content_urls array, then jump straight to PAID on the kanban —
      // the invoice fires below, so for MVP purposes "approved" = "paid".
      const { data: cur } = await supabase
        .from('creator_deals')
        .select('content_urls')
        .eq('id', deal.id)
        .single();
      const existing = (cur?.content_urls as unknown as string[]) ?? [];
      dealPatch.content_urls = [...existing, imageUrl];
      dealPatch.status = 'PAID';
      dealPatch.paid_at = new Date().toISOString();
    } else if (verdict === 'REVIEW') {
      dealPatch.status = 'CONTENT_SUBMITTED';
    }
    // REJECT: do not advance status — creator can resubmit.

    await supabase.from('creator_deals').update(dealPatch).eq('id', deal.id);

    // On APPROVE: fire the "please publish" email AND the payment slip in
    // parallel. Both are idempotent (go_live_sent_at / invoiced_at gates), so
    // duplicate APPROVE uploads won't re-send anything.
    if (verdict === 'APPROVE') {
      void sendGoLiveForDeal(deal.id);
      void sendInvoiceForDeal(deal.id);
    }

    console.log(`[submit-content] deal=${deal.id} verdict=${verdict} ad=${result.ad_readiness?.score} iq=${result.image_quality?.score}`);
    return NextResponse.json({
      success: true,
      submission_id: inserted.id,
      result,
    });
  } catch (err) {
    console.error('[submit-content] exception', err);
    const msg = err instanceof Error ? err.message : 'Submission failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
