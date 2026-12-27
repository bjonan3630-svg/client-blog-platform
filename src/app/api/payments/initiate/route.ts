import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const { amount, email, name, postId, postSlug, purpose } = await req.json();

    if (!amount || Number(amount) < 500 || !email) {
      return NextResponse.json(
        { error: 'Please enter your email and an amount of at least 500 UGX.' },
        { status: 400 }
      );
    }

    const txRef = `NB-UG-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const origin = req.headers.get('origin') || 'http://localhost:3000';
    const redirectUrl = postSlug
      ? `${origin}/blog/${postSlug}?tx_ref=${txRef}`
      : `${origin}/?tx_ref=${txRef}`;

    await sql`
      INSERT INTO payments (tx_ref, provider, network, supporter_name, supporter_email, amount, currency, post_id, status)
      VALUES (${txRef}, 'flutterwave', 'MOMO_OR_CARD', ${name || 'Reader'}, ${email}, ${Number(amount)}, 'UGX', ${postId || null}, 'pending')
    `;

    const flwSecret = process.env.FLW_SECRET_KEY || '';
    if (!flwSecret || flwSecret.includes('placeholder')) {
      return NextResponse.json({
        demoMode: true,
        message: 'Flutterwave test key is still a placeholder. Add your real FLW_SECRET_KEY in .env.local to open live MTN/Airtel checkout.',
        txRef,
      });
    }

    const flwRes = await fetch('https://api.flutterwave.com/v3/payments', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${flwSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tx_ref: txRef,
        amount: Number(amount),
        currency: 'UGX',
        redirect_url: redirectUrl,
        payment_options: 'mobilemoneyuganda, card',
        customer: {
          email,
          name: name || 'Blog Supporter',
        },
        customizations: {
          title: purpose === 'unlock' ? 'Unlock Premium Article' : 'Support the Author',
          description: 'MTN MoMo, Airtel Money, or Card Support',
        },
      }),
    });

    const data = await flwRes.json();
    if (data.status === 'success' && data.data?.link) {
      return NextResponse.json({ checkoutUrl: data.data.link });
    }

    return NextResponse.json({ error: data.message || 'Unable to start payment' }, { status: 502 });
  } catch (err) {
    return NextResponse.json({ error: 'Payment initialization error' }, { status: 500 });
  }
}
