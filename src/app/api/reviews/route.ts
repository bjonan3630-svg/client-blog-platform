import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET() {
  try {
    const reviews = await sql`
      SELECT id, receipt_no, customer_name, rating, comment, created_at
      FROM reviews
      ORDER BY created_at DESC
      LIMIT 12
    `;
    return NextResponse.json({ reviews });
  } catch {
    return NextResponse.json({ reviews: [] });
  }
}

export async function POST(req: Request) {
  try {
    const { receipt_no, customer_name, rating, comment } = await req.json();
    const cleanReceipt = String(receipt_no || '').trim().toUpperCase();

    if (!cleanReceipt || !customer_name || !comment || Number(rating) < 1 || Number(rating) > 5) {
      return NextResponse.json(
        { error: 'Please provide your Receipt Number (CHF-RCPT-...), name, rating, and review.' },
        { status: 400 }
      );
    }

    const orderRows = await sql`
      SELECT id FROM orders
      WHERE UPPER(receipt_no) = ${cleanReceipt}
        AND status IN ('paid', 'preparing', 'delivered')
      LIMIT 1
    `;

    if (orderRows.length === 0) {
      return NextResponse.json(
        { error: 'Receipt number not found or order not yet confirmed. Only verified paid orders can leave a review.' },
        { status: 403 }
      );
    }

    await sql`
      INSERT INTO reviews (receipt_no, customer_name, rating, comment)
      VALUES (${cleanReceipt}, ${customer_name.trim()}, ${Number(rating)}, ${comment.trim()})
    `;

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Could not submit review.' }, { status: 500 });
  }
}
