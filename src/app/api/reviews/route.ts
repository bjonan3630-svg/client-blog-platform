import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET() {
  try {
    const reviews = await sql`
      SELECT id, customer_name, rating, comment, created_at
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
    const { customer_name, rating, comment } = await req.json();

    if (!customer_name || !comment || Number(rating) < 1 || Number(rating) > 5) {
      return NextResponse.json(
        { error: 'Please enter your name, rating, and review.' },
        { status: 400 }
      );
    }

    await sql`
      INSERT INTO reviews (receipt_no, customer_name, rating, comment)
      VALUES ('PUBLIC', ${customer_name.trim()}, ${Number(rating)}, ${comment.trim()})
    `;

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Could not submit review.' }, { status: 500 });
  }
}
