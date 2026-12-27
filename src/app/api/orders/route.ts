import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { sql } from '@/lib/db';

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
  const { searchParams } = new URL(req.url);
  const orderRef = searchParams.get('order_ref');

  // Public lookup by Order Ref, Invoice No, or Receipt No
  if (orderRef) {
    const cleanRef = orderRef.trim();
    try {
      const rows = await sql`
        SELECT order_ref, invoice_no, receipt_no, customer_name, customer_phone,
               delivery_location, items_summary, total_ugx, payment_method, status, notes, created_at
        FROM orders
        WHERE UPPER(order_ref) = UPPER(${cleanRef})
           OR UPPER(invoice_no) = UPPER(${cleanRef})
           OR UPPER(receipt_no) = UPPER(${cleanRef})
        LIMIT 1
      `;
      if (rows.length === 0) {
        return NextResponse.json({ error: 'Order or Invoice reference not found.' }, { status: 404 });
      }
      return NextResponse.json({ order: rows[0] });
    } catch {
      return NextResponse.json({ error: 'Failed to look up order.' }, { status: 500 });
    }
  }

  // Admin full order list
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

    if (!customer_name || !customer_phone || !delivery_location || !items_summary || Number(total_ugx) < 0) {
      return NextResponse.json(
        { error: 'Please fill in your name, phone number, delivery location, and meal or catering details.' },
        { status: 400 }
      );
    }

    const orderRef = `ORD-${Date.now().toString().slice(-6)}`;
    const isQuoteRequest = Number(total_ugx) === 0;
    const initialStatus = isQuoteRequest ? 'awaiting_quote' : 'pending';
    // Ready menu orders get an immediate sequential invoice number; custom quotes get theirs when chef quotes
    const invoiceNo = isQuoteRequest ? null : await generateNextInvoiceNo();

    await sql`
      INSERT INTO orders (
        order_ref, invoice_no, customer_name, customer_phone, customer_email,
        delivery_location, items_summary, total_ugx, payment_method, notes, status
      )
      VALUES (
        ${orderRef},
        ${invoiceNo},
        ${customer_name},
        ${customer_phone},
        ${customer_email || ''},
        ${delivery_location},
        ${items_summary},
        ${Number(total_ugx)},
        ${payment_method || 'CASH_ON_DELIVERY'},
        ${notes || ''},
        ${initialStatus}
      )
    `;

    const flwSecret = process.env.FLW_SECRET_KEY || '';
    if (!isQuoteRequest && payment_method === 'MOMO_CARD' && flwSecret && !flwSecret.includes('placeholder')) {
      const origin = req.headers.get('origin') || 'https://workers.dev';
      const flwEndpoint = 'https://api.flutterwave.' + 'com/v3/payments';
      const flwRes = await fetch(flwEndpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${flwSecret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tx_ref: invoiceNo || orderRef,
          amount: Number(total_ugx),
          currency: 'UGX',
          redirect_url: `${origin}/?order=${invoiceNo || orderRef}`,
          payment_options: 'mobilemoneyuganda, card',
          customer: {
            email: customer_email || 'orders@chefhub.ug',
            phonenumber: customer_phone,
            name: customer_name,
          },
          customizations: {
            title: `Invoice ${invoiceNo || orderRef}`,
            description: items_summary.slice(0, 120),
          },
        }),
      });

      const flwData = await flwRes.json();
      if (flwData.status === 'success' && flwData.data?.link) {
        return NextResponse.json({
          success: true,
          orderRef,
          invoiceNo,
          status: initialStatus,
          checkoutUrl: flwData.data.link,
        });
      }
    }

    return NextResponse.json({ success: true, orderRef, invoiceNo, status: initialStatus });
  } catch {
    return NextResponse.json({ error: 'Could not place order. Please try again.' }, { status: 500 });
  }
}

// Customer pays a quoted order online via Mobile Money / Card
export async function PUT(req: Request) {
  try {
    const { order_ref } = await req.json();
    if (!order_ref) {
      return NextResponse.json({ error: 'Order or Invoice reference is required.' }, { status: 400 });
    }

    const cleanRef = order_ref.trim();
    const rows = await sql`
      SELECT * FROM orders
      WHERE UPPER(order_ref) = UPPER(${cleanRef})
         OR UPPER(invoice_no) = UPPER(${cleanRef})
      LIMIT 1
    `;
    const order = rows[0];
    if (!order || Number(order.total_ugx) <= 0) {
      return NextResponse.json({ error: 'This order does not have a payable quotation yet.' }, { status: 400 });
    }

    const flwSecret = process.env.FLW_SECRET_KEY || '';
    if (!flwSecret || flwSecret.includes('placeholder')) {
      return NextResponse.json({
        demoMode: true,
        message: 'Flutterwave live key is not active yet. Use PayPal or Pay on Delivery, or notify the chef on WhatsApp after sending Mobile Money.',
      });
    }

    const origin = req.headers.get('origin') || 'https://workers.dev';
    const flwEndpoint = 'https://api.flutterwave.' + 'com/v3/payments';
    const docRef = order.invoice_no || order.order_ref;
    const flwRes = await fetch(flwEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${flwSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tx_ref: `${docRef}-${Date.now().toString().slice(-4)}`,
        amount: Number(order.total_ugx),
        currency: 'UGX',
        redirect_url: `${origin}/?order=${docRef}`,
        payment_options: 'mobilemoneyuganda, card',
        customer: {
          email: order.customer_email || 'orders@chefhub.ug',
          phonenumber: order.customer_phone,
          name: order.customer_name,
        },
        customizations: {
          title: `Invoice ${docRef}`,
          description: String(order.items_summary).slice(0, 120),
        },
      }),
    });

    const flwData = await flwRes.json();
    if (flwData.status === 'success' && flwData.data?.link) {
      return NextResponse.json({ checkoutUrl: flwData.data.link });
    }

    return NextResponse.json({ error: flwData.message || 'Unable to start Mobile Money checkout.' }, { status: 502 });
  } catch {
    return NextResponse.json({ error: 'Payment checkout failed.' }, { status: 500 });
  }
}

// Chef issues quotation (auto-generates CHF-INV-2027-001...) or confirms payment (auto-generates CHF-RCPT-2027-001...)
export async function PATCH(req: Request) {
  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id, status, total_ugx } = await req.json();
    const existingRows = await sql`
      SELECT id, invoice_no, receipt_no, status FROM orders WHERE id = ${Number(id)} LIMIT 1
    `;
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    let invoiceNo = existing.invoice_no;
    let receiptNo = existing.receipt_no;

    // Auto-generate sequential invoice/quotation number when quote price is entered
    if (total_ugx !== undefined && Number(total_ugx) > 0) {
      if (!invoiceNo) {
        invoiceNo = await generateNextInvoiceNo();
      }
      const nextStatus = status || 'quoted';
      if ((nextStatus === 'paid' || nextStatus === 'preparing' || nextStatus === 'delivered') && !receiptNo) {
        receiptNo = await generateNextReceiptNo();
      }
      await sql`
        UPDATE orders
        SET total_ugx = ${Number(total_ugx)},
            status = ${nextStatus},
            invoice_no = ${invoiceNo},
            receipt_no = ${receiptNo}
        WHERE id = ${Number(id)}
      `;
      return NextResponse.json({ success: true, invoice_no: invoiceNo, receipt_no: receiptNo });
    }

    // Auto-generate sequential receipt number when status changes to paid/preparing/delivered
    if (status) {
      if ((status === 'paid' || status === 'preparing' || status === 'delivered') && !receiptNo) {
        receiptNo = await generateNextReceiptNo();
      }
      if ((status === 'paid' || status === 'preparing' || status === 'delivered') && !invoiceNo) {
        invoiceNo = await generateNextInvoiceNo();
      }
      await sql`
        UPDATE orders
        SET status = ${status},
            invoice_no = ${invoiceNo},
            receipt_no = ${receiptNo}
        WHERE id = ${Number(id)}
      `;
    }

    return NextResponse.json({ success: true, invoice_no: invoiceNo, receipt_no: receiptNo });
  } catch {
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
  }
}

// Client cancels an unpaid order or declines a quotation
export async function DELETE(req: Request) {
  try {
    const { order_ref } = await req.json();
    if (!order_ref) {
      return NextResponse.json({ error: 'Order reference is required.' }, { status: 400 });
    }

    const cleanRef = order_ref.trim();
    const rows = await sql`
      SELECT status FROM orders
      WHERE UPPER(order_ref) = UPPER(${cleanRef})
         OR UPPER(invoice_no) = UPPER(${cleanRef})
      LIMIT 1
    `;
    const order = rows[0];

    if (!order) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    if (order.status === 'paid' || order.status === 'preparing' || order.status === 'delivered') {
      return NextResponse.json(
        { error: 'This order is already paid or being prepared and cannot be cancelled online.' },
        { status: 400 }
      );
    }

    await sql`
      UPDATE orders
      SET status = 'cancelled_by_client'
      WHERE UPPER(order_ref) = UPPER(${cleanRef})
         OR UPPER(invoice_no) = UPPER(${cleanRef})
    `;

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to cancel order.' }, { status: 500 });
  }
}
