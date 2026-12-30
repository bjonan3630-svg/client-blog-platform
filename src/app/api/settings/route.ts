import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { sql } from '@/lib/db';

export async function GET() {
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS site_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `;
    const rows = await sql`SELECT value FROM site_settings WHERE key = 'website_status' LIMIT 1`;
    return NextResponse.json({ website_status: rows[0]?.value || 'online' });
  } catch {
    return NextResponse.json({ website_status: 'online' });
  }
}

export async function POST(req: Request) {
  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { website_status } = await req.json();
    const statusVal = website_status === 'paused' ? 'paused' : 'online';
    await sql`
      INSERT INTO site_settings (key, value)
      VALUES ('website_status', ${statusVal})
      ON CONFLICT (key) DO UPDATE SET value = ${statusVal}
    `;
    return NextResponse.json({ success: true, website_status: statusVal });
  } catch {
    return NextResponse.json({ error: 'Failed to update website status' }, { status: 500 });
  }
}

export async function DELETE() {
  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await sql`TRUNCATE TABLE orders RESTART IDENTITY`;
    await sql`TRUNCATE TABLE reviews RESTART IDENTITY`;
    await sql`TRUNCATE TABLE pantry_items RESTART IDENTITY`;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to reset test records' }, { status: 500 });
  }
}
