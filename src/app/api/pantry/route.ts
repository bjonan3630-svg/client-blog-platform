import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { sql } from '@/lib/db';

async function ensurePantryTable() {
  await sql`
    CREATE TABLE IF NOT EXISTS pantry_items (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT DEFAULT 'Vegetables',
      quantity NUMERIC(10, 2) NOT NULL DEFAULT 0,
      unit TEXT NOT NULL DEFAULT 'kg',
      unit_cost_ugx INTEGER NOT NULL DEFAULT 0,
      reorder_level NUMERIC(10, 2) NOT NULL DEFAULT 2,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;
}

export async function GET() {
  try {
    await ensurePantryTable();
    const items = await sql`
      SELECT id, name, category, quantity, unit, unit_cost_ugx, reorder_level, updated_at
      FROM pantry_items
      ORDER BY category ASC, name ASC
    `;
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ items: [] });
  }
}

export async function POST(req: Request) {
  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await ensurePantryTable();
    const { name, category, quantity, unit, unit_cost_ugx, reorder_level } = await req.json();

    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: 'Item name is required' }, { status: 400 });
    }

    await sql`
      INSERT INTO pantry_items (name, category, quantity, unit, unit_cost_ugx, reorder_level)
      VALUES (
        ${String(name).trim()},
        ${category || 'Vegetables'},
        ${Number(quantity) || 0},
        ${unit || 'kg'},
        ${Number(unit_cost_ugx) || 0},
        ${Number(reorder_level) || 2}
      )
    `;

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to add pantry item' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id, quantity, unit_cost_ugx } = await req.json();
    if (!id) {
      return NextResponse.json({ error: 'Item ID required' }, { status: 400 });
    }

    await sql`
      UPDATE pantry_items
      SET quantity = GREATEST(0, ${Number(quantity)}),
          unit_cost_ugx = ${Number(unit_cost_ugx)},
          updated_at = NOW()
      WHERE id = ${Number(id)}
    `;

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to update stock' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await req.json();
    await sql`DELETE FROM pantry_items WHERE id = ${Number(id)}`;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete item' }, { status: 500 });
  }
}
