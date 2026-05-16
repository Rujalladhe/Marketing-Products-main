import { NextRequest, NextResponse } from 'next/server';
import { callGroqVision } from '@/lib/groq/client';

const SYSTEM_PROMPT = `You are a content moderator reviewing influencer ad submissions for a D2C brand.
You analyze a single image and return STRICT JSON only — no prose, no markdown fences.
Be precise and conservative. If you are unsure, mark fields as empty/false rather than guessing.`;

const USER_PROMPT = `Analyze the attached image and return JSON with this exact shape:
{
  "unsafe_content": {
    "flagged": boolean,
    "categories": string[],
    "reasons": string[]
  },
  "visible_brands": string[],
  "products": string[],
  "extracted_text": string,
  "ad_readiness": {
    "score": number,
    "issues": string[],
    "suggestions": string[]
  },
  "image_quality": {
    "score": number,
    "resolution_ok": boolean,
    "lighting_ok": boolean,
    "focus_ok": boolean,
    "notes": string
  },
  "overall_verdict": "APPROVE" | "REVIEW" | "REJECT"
}

Scoring rules:
- ad_readiness.score: 0-10 (10 = polished, on-brand, ready to publish)
- image_quality.score: 0-10 (10 = professional quality)
- unsafe categories may include: nudity, violence, hate, drugs, weapons, gore, minors
- overall_verdict: REJECT if unsafe_content.flagged; APPROVE if both scores >= 7 and not flagged; otherwise REVIEW.`;

export async function POST(req: NextRequest) {
  try {
    const { imageUrl } = await req.json();
    if (!imageUrl || typeof imageUrl !== 'string') {
      return NextResponse.json({ error: 'imageUrl required' }, { status: 400 });
    }

    const raw = await callGroqVision(SYSTEM_PROMPT, USER_PROMPT, imageUrl, {
      parseJson: true,
      maxTokens: 1500,
    });

    let result: Record<string, unknown>;
    try {
      result = JSON.parse(raw);
    } catch {
      console.error('[moderate-image] invalid JSON from model:', raw);
      return NextResponse.json({ error: 'Model returned invalid JSON', raw }, { status: 502 });
    }

    return NextResponse.json({ success: true, result });
  } catch (err) {
    console.error('[moderate-image] error:', err);
    const msg = err instanceof Error ? err.message : 'Moderation failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
