'use client';

import { useState } from 'react';

interface SupportBoxProps {
  paypalHandle: string;
  postId?: number;
  postSlug?: string;
  isPremiumUnlock?: boolean;
  defaultAmountUgx?: number;
}

export default function SupportBox({
  paypalHandle,
  postId,
  postSlug,
  isPremiumUnlock = false,
  defaultAmountUgx = 5000,
}: SupportBoxProps) {
  const [amount, setAmount] = useState(defaultAmountUgx);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const quickAmounts = [2000, 5000, 10000, 25000];
  const usdEquivalent = Math.max(2, Math.round(amount / 3700));

  async function handleMobileMoneyPay(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatusMsg('');

    const res = await fetch('/api/payments/initiate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount,
        name,
        email,
        postId,
        postSlug,
        purpose: isPremiumUnlock ? 'unlock' : 'tip',
      }),
    });

    const data = await res.json();
    setLoading(false);

    if (data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
    } else if (data.demoMode) {
      setStatusMsg(data.message);
    } else {
      setStatusMsg(data.error || 'Could not start Mobile Money payment.');
    }
  }

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 my-8 space-y-5">
      <div>
        <span className="inline-block text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-200/70 px-2.5 py-1 rounded-full mb-2">
          {isPremiumUnlock ? 'Premium Article' : 'Support This Blog'}
        </span>
        <h3 className="text-xl font-bold text-slate-900">
          {isPremiumUnlock
            ? `Unlock Full Article (${defaultAmountUgx.toLocaleString()} UGX)`
            : 'Buy the Author a Coffee via Mobile Money or PayPal'}
        </h3>
        <p className="text-sm text-slate-600 mt-1">
          Pay instantly with <strong>MTN MoMo</strong>, <strong>Airtel Money</strong>, Visa/Mastercard, or international <strong>PayPal</strong>.
        </p>
      </div>

      {!isPremiumUnlock && (
        <div className="flex flex-wrap gap-2">
          {quickAmounts.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAmount(preset)}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold border transition ${
                amount === preset
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'
              }`}
            >
              {preset.toLocaleString()} UGX
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleMobileMoneyPay} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="number"
            min={500}
            value={amount}
            readOnly={isPremiumUnlock}
            onChange={(e) => setAmount(Number(e.target.value))}
            placeholder="Amount (UGX)"
            className="border border-slate-300 bg-white rounded-lg px-3 py-2 text-sm text-slate-900"
            required
          />
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your Name (Optional)"
            className="border border-slate-300 bg-white rounded-lg px-3 py-2 text-sm text-slate-900"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Your Email (for receipt)"
            className="border border-slate-300 bg-white rounded-lg px-3 py-2 text-sm text-slate-900"
            required
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2.5 px-4 rounded-lg text-sm transition"
          >
            {loading ? 'Connecting Gateway...' : `Pay ${amount.toLocaleString()} UGX (MTN / Airtel / Card)`}
          </button>

          <a
            href={`https://paypal.com${paypalHandle}/${usdEquivalent}USD`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 text-center bg-[#0070ba] hover:bg-[#005ea6] text-white font-semibold py-2.5 px-4 rounded-lg text-sm transition"
          >
            Support via PayPal (~${usdEquivalent} USD)
          </a>
        </div>
      </form>

      {statusMsg && (
        <p className="text-xs font-medium text-amber-900 bg-amber-100 border border-amber-300 rounded-lg p-3">
          {statusMsg}
        </p>
      )}
    </div>
  );
}
