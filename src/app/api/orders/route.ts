import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { sql } from '@/lib/db';

export async function GET() {
  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const orders = await sql`
      SELECT * FROM orders ORDER BY created_at DESC LIMIT 100
    `;
    return NextResponse.json({ orders });
  } catch {
    return NextResponse.json({ error: 'Failed to load orders' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      customer_name,
      customer_phone,
      customer_email,
      delivery_location,
      items_summary,
      total_ugx,
      payment_method,
      notes,
    } = body;

    if (!customer_name || !customer_phone || !delivery_location || !items_summary || Number(total_ugx) <= 0) {
      return NextResponse.json(
        { error: 'Please fill in your name, phone number, delivery location, and at least one dish.' },
        { status: 400 }
      );
    }

    const orderRef = `ORD-${Date.now().toString().slice(-6)}`;

    await sql`
      INSERT INTO orders (
        order_ref, customer_name, customer_phone, customer_email,
        delivery_location, items_summary, total_ugx, payment_method, notes, status
      )
      VALUES (
        ${orderRef},
        ${customer_name},
        ${customer_phone},
        ${customer_email || ''},
        ${delivery_location},
        ${items_summary},
        ${Number(total_ugx)},
        ${payment_method || 'CASH_ON_DELIVERY'},
        ${notes || ''},
        'pending'
      )
    `;

    // If customer chose Mobile Money / Card and live Flutterwave key is configured, generate checkout link
    const flwSecret = process.env.FLW_SECRET_KEY || '';
    if (payment_method === 'MOMO_CARD' && flwSecret && !flwSecret.includes('placeholder')) {
      const origin = req.headers.get('origin') || 'https://workers.dev';
      const flwEndpoint = 'https://api.flutterwave.' + 'com/v3/payments';
      const flwRes = await fetch(flwEndpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${flwSecret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tx_ref: orderRef,
          amount: Number(total_ugx),
          currency: 'UGX',
          redirect_url: `${origin}/?order=${orderRef}`,
          payment_options: 'mobilemoneyuganda, card',
          customer: {
            email: customer_email || 'orders@chefhub.ug',
            phonenumber: customer_phone,
            name: customer_name,
          },
          customizations: {
            title: `Meal Order ${orderRef}`,
            description: items_summary.slice(0, 120),
          },
        }),
      });

      const flwData = await flwRes.json();
      if (flwData.status === 'success' && flwData.data?.link) {
        return NextResponse.json({ success: true, orderRef, checkoutUrl: flwData.data.link });
      }
    }

    return NextResponse.json({ success: true, orderRef });
  } catch {
    return NextResponse.json({ error: 'Could not place order. Please try again.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id, status } = await req.json();
    await sql`UPDATE orders SET status = ${status} WHERE id = ${Number(id)}`;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to update order status' }, { status: 500 });
  }
}
