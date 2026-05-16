import { NextRequest, NextResponse } from 'next/server';
import { createOrder, IS_DEMO_MODE, PLANS, type PlanKey } from '@/lib/razorpay';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { plan } = body as { plan: PlanKey };

    if (!plan || !(plan in PLANS)) {
      return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });
    }

    const order = await createOrder(plan);

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? '',
      isDemo: IS_DEMO_MODE,
    });
  } catch (err) {
    console.error('[payment] create-order error:', err);
    return NextResponse.json({ error: 'Failed to create order' }, { status: 500 });
  }
}
