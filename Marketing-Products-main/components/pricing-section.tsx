'use client';

import { useState } from 'react';
import { Check, Zap, Building2, Sparkles, CreditCard, Shield, X, Loader2, CheckCircle2 } from 'lucide-react';

// ── Razorpay window type ──────────────────────────────────────────────────────
declare global {
  interface Window {
    Razorpay: new (opts: RazorpayOptions) => { open(): void };
  }
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler(response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }): void;
  prefill: { name: string; email: string };
  theme: { color: string };
  modal: { ondismiss(): void };
}

// ── Plan definitions (mirrors lib/razorpay.ts) ────────────────────────────────
const PLANS = [
  {
    key: 'free' as const,
    name: 'Free',
    price: 0,
    label: '₹0',
    period: 'forever',
    icon: Sparkles,
    description: 'Perfect for exploring Marketica',
    highlight: false,
    features: [
      '5 AI strategy reports / month',
      '3 active campaigns',
      '10 influencer searches',
      'AI content generation',
      'Basic analytics',
      'Email support',
    ],
    cta: 'Get started free',
  },
  {
    key: 'pro' as const,
    name: 'Pro',
    price: 299900,
    label: '₹2,999',
    period: 'per month',
    icon: Zap,
    description: 'For growing brands scaling their reach',
    highlight: true,
    features: [
      'Unlimited AI strategy reports',
      'Unlimited campaigns',
      '100 influencer searches / month',
      'Autonomous outreach agent (Charlie)',
      'Advanced analytics & ROAS tracking',
      'Contract & content workflow',
      'Priority email support',
    ],
    cta: 'Subscribe to Pro',
  },
  {
    key: 'agency' as const,
    name: 'Agency',
    price: 799900,
    label: '₹7,999',
    period: 'per month',
    icon: Building2,
    description: 'For agencies managing multiple brands',
    highlight: false,
    features: [
      'Everything in Pro',
      'Up to 5 team members',
      'Unlimited influencer searches',
      'White-label campaign reports',
      'Gifting campaign automation',
      'Dedicated account manager',
      'SLA support',
    ],
    cta: 'Subscribe to Agency',
  },
];

// ── Demo simulation modal ─────────────────────────────────────────────────────
type SimStep = 'form' | 'processing' | 'success';

function DemoModal({
  plan,
  onClose,
  onSuccess,
}: {
  plan: (typeof PLANS)[number];
  onClose(): void;
  onSuccess(): void;
}) {
  const [step, setStep] = useState<SimStep>('form');

  function handlePay() {
    setStep('processing');
    setTimeout(() => {
      setStep('success');
      setTimeout(onSuccess, 1800);
    }, 2200);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="bg-gray-900 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
              <CreditCard className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-white text-sm font-semibold">Marketica Payment</p>
              <p className="text-white/50 text-xs">{plan.label} / month</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 bg-amber-400/20 text-amber-300 text-xs font-medium rounded-full">
              Demo Mode
            </span>
            {step !== 'processing' && (
              <button onClick={onClose} className="text-white/50 hover:text-white transition-colors">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-6">
          {step === 'form' && (
            <>
              <p className="text-xs text-amber-600 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 mb-5">
                This is a demo simulation. No real payment is processed.
              </p>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-gray-500 block mb-1.5">Card number</label>
                  <div className="flex items-center gap-2 px-3 py-2.5 border border-gray-200 rounded-xl bg-gray-50 text-sm font-mono text-gray-700">
                    <CreditCard className="w-4 h-4 text-gray-400" />
                    4111 1111 1111 1111
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-gray-500 block mb-1.5">Expiry</label>
                    <div className="px-3 py-2.5 border border-gray-200 rounded-xl bg-gray-50 text-sm font-mono text-gray-700">
                      12 / 28
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-500 block mb-1.5">CVV</label>
                    <div className="px-3 py-2.5 border border-gray-200 rounded-xl bg-gray-50 text-sm font-mono text-gray-700">
                      •••
                    </div>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 block mb-1.5">Name on card</label>
                  <div className="px-3 py-2.5 border border-gray-200 rounded-xl bg-gray-50 text-sm text-gray-700">
                    Demo User
                  </div>
                </div>
              </div>

              <button
                onClick={handlePay}
                className="mt-6 w-full py-3 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-800 transition-colors flex items-center justify-center gap-2"
              >
                <Shield className="w-4 h-4" />
                Pay {plan.label}
              </button>

              <p className="text-center text-xs text-gray-400 mt-3 flex items-center justify-center gap-1">
                <Shield className="w-3 h-3" /> Secured by Razorpay
              </p>
            </>
          )}

          {step === 'processing' && (
            <div className="py-10 text-center">
              <Loader2 className="w-10 h-10 text-gray-400 animate-spin mx-auto mb-4" />
              <p className="text-gray-700 font-medium">Processing payment…</p>
              <p className="text-xs text-gray-400 mt-1">Communicating with your bank</p>
            </div>
          )}

          {step === 'success' && (
            <div className="py-10 text-center">
              <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8 text-emerald-500" />
              </div>
              <p className="text-gray-900 font-semibold text-lg">Payment successful!</p>
              <p className="text-xs text-gray-400 mt-1">Welcome to Marketica {plan.name}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Success banner ────────────────────────────────────────────────────────────
function SuccessBanner({ plan, onClose }: { plan: string; onClose(): void }) {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-gray-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl">
      <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
      <div>
        <p className="text-sm font-semibold">You're on {plan}!</p>
        <p className="text-xs text-white/60">Your subscription is active. Redirecting…</p>
      </div>
      <button onClick={onClose} className="ml-2 text-white/40 hover:text-white transition-colors">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export function PricingSection() {
  const [loading, setLoading] = useState<string | null>(null);
  const [demoModal, setDemoModal] = useState<(typeof PLANS)[number] | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function loadRazorpayScript(): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof window !== 'undefined' && window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function handleSubscribe(plan: (typeof PLANS)[number]) {
    if (plan.key === 'free') {
      window.location.href = '/signup';
      return;
    }

    setLoading(plan.key);

    try {
      const res = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: plan.key }),
      });

      const data = await res.json() as {
        orderId: string;
        amount: number;
        currency: string;
        keyId: string;
        isDemo: boolean;
        error?: string;
      };

      if (!res.ok || data.error) {
        alert(data.error ?? 'Something went wrong. Please try again.');
        return;
      }

      if (data.isDemo) {
        setDemoModal(plan);
        return;
      }

      // Real Razorpay checkout
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        alert('Failed to load payment gateway. Please check your connection.');
        return;
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: 'Marketica',
        description: plan.name + ' Plan Subscription',
        order_id: data.orderId,
        prefill: { name: '', email: '' },
        theme: { color: '#111827' },
        modal: {
          ondismiss() {
            setLoading(null);
          },
        },
        async handler(response) {
          await fetch('/api/payment/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...response, plan: plan.key }),
          });
          setSuccess(plan.name);
          setTimeout(() => (window.location.href = '/signup'), 3000);
        },
      });

      rzp.open();
    } catch (err) {
      console.error(err);
      alert('Unexpected error. Please try again.');
    } finally {
      setLoading(null);
    }
  }

  function handleDemoSuccess() {
    const planName = demoModal?.name ?? '';
    setDemoModal(null);
    setSuccess(planName);
    setTimeout(() => (window.location.href = '/signup'), 3000);
  }

  return (
    <section id="pricing" className="px-8 lg:px-24 py-24 bg-white">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-full mb-6 border border-gray-100">
            <Zap className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-xs font-medium text-gray-600 uppercase tracking-wide">Pricing</span>
          </div>
          <h3 className="text-4xl font-bold tracking-tight mb-4">Simple, transparent pricing</h3>
          <p className="text-gray-500 max-w-xl mx-auto">
            Start free. Scale when you're ready. No hidden fees, cancel anytime.
          </p>
        </div>

        {/* Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {PLANS.map((plan) => {
            const Icon = plan.icon;
            const isLoading = loading === plan.key;

            return (
              <div
                key={plan.key}
                className={[
                  'rounded-2xl border p-8 flex flex-col transition-all duration-300',
                  plan.highlight
                    ? 'bg-gray-900 border-gray-800 shadow-2xl shadow-gray-900/20 scale-105'
                    : 'bg-white border-gray-100 hover:shadow-xl hover:border-gray-200',
                ].join(' ')}
              >
                {/* Badge */}
                {plan.highlight && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white/10 rounded-full mb-6 self-start">
                    <Sparkles className="w-3 h-3 text-amber-300" />
                    <span className="text-xs font-semibold text-amber-300">Most popular</span>
                  </div>
                )}

                {/* Icon + name */}
                <div className={['w-11 h-11 rounded-xl flex items-center justify-center mb-5', plan.highlight ? 'bg-white/10' : 'bg-gray-100'].join(' ')}>
                  <Icon className={['w-5 h-5', plan.highlight ? 'text-white' : 'text-gray-700'].join(' ')} />
                </div>

                <h4 className={['text-xl font-bold mb-1', plan.highlight ? 'text-white' : 'text-gray-900'].join(' ')}>
                  {plan.name}
                </h4>
                <p className={['text-sm mb-6', plan.highlight ? 'text-gray-400' : 'text-gray-500'].join(' ')}>
                  {plan.description}
                </p>

                {/* Price */}
                <div className="mb-8">
                  <span className={['text-4xl font-bold', plan.highlight ? 'text-white' : 'text-gray-900'].join(' ')}>
                    {plan.label}
                  </span>
                  {plan.price > 0 && (
                    <span className={['text-sm ml-1', plan.highlight ? 'text-gray-400' : 'text-gray-500'].join(' ')}>
                      /{plan.period}
                    </span>
                  )}
                  {plan.price === 0 && (
                    <span className={['text-sm ml-1', plan.highlight ? 'text-gray-400' : 'text-gray-500'].join(' ')}>
                      {plan.period}
                    </span>
                  )}
                </div>

                {/* CTA */}
                <button
                  onClick={() => handleSubscribe(plan)}
                  disabled={isLoading}
                  className={[
                    'w-full py-3 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 mb-8',
                    plan.highlight
                      ? 'bg-white text-gray-900 hover:bg-gray-100'
                      : 'bg-gray-900 text-white hover:bg-gray-800',
                    isLoading ? 'opacity-70 cursor-not-allowed' : '',
                  ].join(' ')}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating order…
                    </>
                  ) : (
                    plan.cta
                  )}
                </button>

                {/* Features */}
                <ul className="space-y-3 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check className={['w-4 h-4 mt-0.5 flex-shrink-0', plan.highlight ? 'text-emerald-400' : 'text-gray-400'].join(' ')} />
                      <span className={['text-sm', plan.highlight ? 'text-gray-300' : 'text-gray-600'].join(' ')}>
                        {f}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Trust note */}
        <div className="flex items-center justify-center gap-6 mt-12 text-xs text-gray-400">
          <span className="flex items-center gap-1.5"><Shield className="w-3.5 h-3.5" /> SSL encrypted</span>
          <span className="flex items-center gap-1.5"><CreditCard className="w-3.5 h-3.5" /> Powered by Razorpay</span>
          <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> Cancel anytime</span>
        </div>
      </div>

      {/* Demo modal */}
      {demoModal && (
        <DemoModal
          plan={demoModal}
          onClose={() => { setDemoModal(null); setLoading(null); }}
          onSuccess={handleDemoSuccess}
        />
      )}

      {/* Success banner */}
      {success && (
        <SuccessBanner plan={success} onClose={() => setSuccess(null)} />
      )}
    </section>
  );
}
