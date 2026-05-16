import { NextRequest, NextResponse } from 'next/server';
import { verifySignature, type PlanKey } from '@/lib/razorpay';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, plan } = body as {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
      plan: PlanKey;
    };

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json({ error: 'Missing payment fields' }, { status: 400 });
    }

    const valid = verifySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature);

    if (!valid) {
      return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });
    }

    // TODO: update user plan_type in Supabase here once auth context is available
    console.log(`[payment] verified: plan=${plan} order=${razorpay_order_id} payment=${razorpay_payment_id}`);

    return NextResponse.json({ success: true, plan });
  } catch (err) {
    console.error('[payment] verify error:', err);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
