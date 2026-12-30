import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { sql } from '@/lib/db';

async function ensureOrderColumns() {
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS invoice_no TEXT UNIQUE`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS receipt_no TEXT UNIQUE`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'Not Paid'`;
}

async function generateNextInvoiceNo(): Promise<string> {
  const rows = await sql`
    SELECT invoice_no FROM orders
    WHERE invoice_no LIKE 'CHF-INV-2027-%'
    ORDER BY id DESC
  `;
  let maxSeq = 0;
  for (const r of rows) {
    const num = parseInt(String(r.invoice_no).replace('CHF-INV-2027-', ''), 10);
    if (!isNaN(num) && num > maxSeq) maxSeq = num;
  }
  return `CHF-INV-2027-${String(maxSeq + 1).padStart(3, '0')}`;
}

async function generateNextReceiptNo(): Promise<string> {
  const rows = await sql`
    SELECT receipt_no FROM orders
    WHERE receipt_no LIKE 'CHF-RCPT-2027-%'
    ORDER BY id DESC
  `;
  let maxSeq = 0;
  for (const r of rows) {
    const num = parseInt(String(r.receipt_no).replace('CHF-RCPT-2027-', ''), 10);
    if (!isNaN(num) && num > maxSeq) maxSeq = num;
  }
  return `CHF-RCPT-2027-${String(maxSeq + 1).padStart(3, '0')}`;
}

export async function GET(req: Request) {
  await ensureOrderColumns();
  const url = new URL(req.url);
  const orderRef = url.searchParams.get('order_ref');

  if (orderRef) {
    const cleanRef = orderRef.trim().toUpperCase();
    const rows = await sql`
      SELECT id, order_ref, invoice_no, receipt_no, customer_name, customer_phone,
             delivery_location, items_summary, total_ugx, payment_method, status, payment_status, created_at
      FROM orders
      WHERE UPPER(order_ref) = ${cleanRef}
         OR UPPER(invoice_no) = ${cleanRef}
         OR UPPER(receipt_no) = ${cleanRef}
      LIMIT 1
    `;
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }
    return NextResponse.json({ order: rows[0] });
  }

  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const orders = await sql`
      SELECT id, order_ref, invoice_no, receipt_no, customer_name, customer_phone, customer_email,
             delivery_location, items_summary, total_ugx, payment_method, status, payment_status, notes, created_at
      FROM orders
      ORDER BY created_at DESC
      LIMIT 100
    `;
    return NextResponse.json({ orders });
  } catch {
    return NextResponse.json({ error: 'Failed to load orders' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureOrderColumns();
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

    if (!customer_name || !customer_phone || !delivery_location || !items_summary) {
      return NextResponse.json(
        { error: 'Please fill in your name, phone number, delivery location, and order details.' },
        { status: 400 }
      );
    }

    const invoiceNo = await generateNextInvoiceNo();
    const orderRef = invoiceNo;
    const isQuoteRequest = Number(total_ugx) === 0;
    const initialStatus = isQuoteRequest ? 'awaiting_quote' : 'waiting';

    await sql`
      INSERT INTO orders (
        order_ref, invoice_no, customer_name, customer_phone, customer_email,
        delivery_location, items_summary, total_ugx, payment_method, status, payment_status, notes
      )
      VALUES (
        ${orderRef},
        ${invoiceNo},
        ${customer_name},
        ${customer_phone},
        ${customer_email || ''},
        ${delivery_location},
        ${items_summary},
        ${Number(total_ugx) || 0},
        ${payment_method || 'CASH_ON_DELIVERY'},
        ${initialStatus},
        'Not Paid',
        ${notes || ''}
      )
    `;

    return NextResponse.json({
      success: true,
      orderRef,
      invoiceNo,
      status: initialStatus,
    });
  } catch {
    return NextResponse.json({ error: 'Could not place order. Please try again.' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    await ensureOrderColumns();
    const { order_ref } = await req.json();
    const cleanRef = String(order_ref || '').trim().toUpperCase();

    const rows = await sql`
      SELECT id, order_ref, invoice_no, customer_name, customer_phone, customer_email, total_ugx
      FROM orders
      WHERE UPPER(order_ref) = ${cleanRef}
         OR UPPER(invoice_no) = ${cleanRef}
      LIMIT 1
    `;

    const order = rows[0];
    if (!order || Number(order.total_ugx) <= 0) {
      return NextResponse.json({ error: 'Quotation amount has not been set yet.' }, { status: 400 });
    }

    const flwKey = process.env.FLW_SECRET_KEY || '';
    if (!flwKey || flwKey.includes('placeholder')) {
      return NextResponse.json({
        success: true,
        demoMode: true,
        message: 'Mobile Money payment link is in demo mode until Flutterwave API key is added.',
      });
    }

    const origin = new URL(req.url).origin;
    const flwEndpoint = 'https://api.flutterwave.' + 'com/v3/payments';
    const paymentRef = order.invoice_no || order.order_ref;

    const flwRes = await fetch(flwEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${flwKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tx_ref: `${paymentRef}-${Date.now().toString().slice(-4)}`,
        amount: Number(order.total_ugx),
        currency: 'UGX',
        redirect_url: `${origin}/?order=${paymentRef}&paid=1`,
        customer: {
          email: order.customer_email || 'customer@chefstable.ug',
          phonenumber: order.customer_phone,
          name: order.customer_name,
        },
        customizations: {
          title: "Chef's Table & Food Hub",
          description: `Invoice ${paymentRef}`,
        },
      }),
    });

    const flwData = await flwRes.json();
    if (flwData?.data?.link) {
      return NextResponse.json({ success: true, checkoutUrl: flwData.data.link });
    }
    return NextResponse.json({ error: 'Could not initialize Flutterwave checkout.' }, { status: 500 });
  } catch {
    return NextResponse.json({ error: 'Payment request failed.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { order_ref } = await req.json();
    const cleanRef = String(order_ref || '').trim().toUpperCase();
    if (!cleanRef) {
      return NextResponse.json({ error: 'Order reference is required.' }, { status: 400 });
    }

    await sql`
      UPDATE orders
      SET status = 'cancelled_by_client',
          payment_status = 'Not Paid'
      WHERE (UPPER(order_ref) = ${cleanRef} OR UPPER(invoice_no) = ${cleanRef})
        AND status IN ('waiting', 'awaiting_quote', 'quoted', 'pending')
    `;

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Could not cancel order.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await ensureOrderColumns();
    const { id, status, payment_status, total_ugx } = await req.json();
    const existingRows = await sql`
      SELECT id, invoice_no, receipt_no, status, payment_status FROM orders WHERE id = ${Number(id)} LIMIT 1
    `;
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    let invoiceNo = existing.invoice_no;
    let receiptNo = existing.receipt_no;
    let nextStatus = status !== undefined ? status : existing.status;
    let nextPayStatus = payment_status !== undefined ? payment_status : (existing.payment_status || 'Not Paid');

    if (total_ugx !== undefined && Number(total_ugx) > 0) {
      if (!invoiceNo) invoiceNo = await generateNextInvoiceNo();
      nextStatus = 'quoted';
      await sql`
        UPDATE orders
        SET total_ugx = ${Number(total_ugx)},
            status = ${nextStatus},
            invoice_no = ${invoiceNo},
            receipt_no = ${receiptNo},
            payment_status = ${nextPayStatus}
        WHERE id = ${Number(id)}
      `;
      return NextResponse.json({ success: true, invoice_no: invoiceNo, receipt_no: receiptNo });
    }

    if (nextPayStatus === 'Paid' || nextStatus === 'paid') {
      nextPayStatus = 'Paid';
      if (!receiptNo) receiptNo = await generateNextReceiptNo();
      if (!invoiceNo) invoiceNo = await generateNextInvoiceNo();
      if (['waiting', 'pending', 'quoted', 'awaiting_quote', 'paid'].includes(nextStatus)) {
        nextStatus = 'open';
      }
    } else if (payment_status === 'Not Paid' && existing.status === 'open') {
      nextStatus = 'waiting';
    }

    await sql`
      UPDATE orders
      SET status = ${nextStatus},
          payment_status = ${nextPayStatus},
          invoice_no = ${invoiceNo},
          receipt_no = ${receiptNo}
      WHERE id = ${Number(id)}
    `;

    return NextResponse.json({ success: true, invoice_no: invoiceNo, receipt_no: receiptNo });
  } catch {
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
  }
}
