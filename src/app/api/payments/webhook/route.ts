import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function POST(req: Request) {
  const secretHash = process.env.FLW_WEBHOOK_HASH;
  const signature = req.headers.get('verif-hash');

  if (!secretHash || signature !== secretHash) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  try {
    const payload = await req.json();
    const txRef = payload?.data?.tx_ref;
    const status = payload?.data?.status;
    const paymentType = payload?.data?.payment_type || 'MOMO';

    if (txRef && status === 'successful') {
      await sql`
        UPDATE payments
        SET status = 'successful', network = ${paymentType.toUpperCase()}
        WHERE tx_ref = ${txRef}
      `;
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
