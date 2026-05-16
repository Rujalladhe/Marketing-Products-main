import crypto from 'crypto';

const KEY_ID = process.env.RAZORPAY_KEY_ID ?? '';
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET ?? '';

// Demo mode when no real keys are configured
export const IS_DEMO_MODE =
  !KEY_ID ||
  KEY_ID === 'rzp_test_your_key_id_here' ||
  KEY_SECRET === 'your_key_secret_here';

export const PLANS = {
  pro: { amount: 299900, label: 'Pro Plan', currency: 'INR' },
  agency: { amount: 799900, label: 'Agency Plan', currency: 'INR' },
} as const;

export type PlanKey = keyof typeof PLANS;

export async function createOrder(plan: PlanKey) {
  const { amount, currency, label } = PLANS[plan];
  const receipt = `rcpt_${plan}_${Date.now()}`;

  if (IS_DEMO_MODE) {
    return {
      id: `demo_order_${Date.now()}`,
      amount,
      currency,
      receipt,
      isDemo: true,
    };
  }

  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString('base64')}`,
    },
    body: JSON.stringify({ amount, currency, receipt, notes: { plan: label } }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Razorpay order creation failed: ${err}`);
  }

  return res.json() as Promise<{ id: string; amount: number; currency: string; receipt: string }>;
}

export function verifySignature(orderId: string, paymentId: string, signature: string): boolean {
  if (IS_DEMO_MODE) return true;

  const expected = crypto
    .createHmac('sha256', KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  return expected === signature;
}
