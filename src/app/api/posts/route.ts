import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { sql } from '@/lib/db';

function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

export async function GET() {
  try {
    const posts = await sql`
      SELECT id, title, slug, excerpt, category, meal_type, cuisine, main_ingredient,
             prep_time, servings, cover_image_url, video_url, is_premium, price_ugx, published, created_at
      FROM posts
      ORDER BY created_at DESC
    `;
    return NextResponse.json({ posts });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch dishes' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const {
      title,
      excerpt,
      content,
      cover_image_url,
      video_url,
      category,
      meal_type,
      cuisine,
      main_ingredient,
      prep_time,
      servings,
      is_premium,
      price_ugx,
      published,
    } = body;

    if (!title) {
      return NextResponse.json({ error: 'Dish title is required' }, { status: 400 });
    }

    const slug = `${slugify(title)}-${Date.now().toString().slice(-4)}`;

    const result = await sql`
      INSERT INTO posts (
        title, slug, excerpt, content, cover_image_url, video_url,
        category, meal_type, cuisine, main_ingredient, prep_time, servings, is_premium, price_ugx, published
      )
      VALUES (
        ${title},
        ${slug},
        ${excerpt || ''},
        ${content || excerpt || title},
        ${cover_image_url || ''},
        ${video_url || ''},
        ${category || 'Recipes'},
        ${meal_type || 'Lunch'},
        ${cuisine || 'African'},
        ${main_ingredient || 'Chicken'},
        ${prep_time || '45 mins'},
        ${servings || 'Serves 2'},
        ${Boolean(is_premium)},
        ${Number(price_ugx) || 0},
        ${Boolean(published)}
      )
      RETURNING id, slug
    `;

    return NextResponse.json({ success: true, post: result[0] });
  } catch {
    return NextResponse.json({ error: 'Failed to save dish' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id, price_ugx, published } = await req.json();
    if (!id) {
      return NextResponse.json({ error: 'Dish ID is required' }, { status: 400 });
    }

    if (price_ugx !== undefined && published !== undefined) {
      await sql`
        UPDATE posts
        SET price_ugx = ${Number(price_ugx)}, published = ${Boolean(published)}
        WHERE id = ${Number(id)}
      `;
    } else if (price_ugx !== undefined) {
      await sql`
        UPDATE posts SET price_ugx = ${Number(price_ugx)} WHERE id = ${Number(id)}
      `;
    } else if (published !== undefined) {
      await sql`
        UPDATE posts SET published = ${Boolean(published)} WHERE id = ${Number(id)}
      `;
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to update dish' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const cookieStore = await cookies();
  if (cookieStore.get('admin_session')?.value !== 'authenticated') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: 'Dish ID is required' }, { status: 400 });
    }

    await sql`DELETE FROM posts WHERE id = ${Number(id)}`;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete dish' }, { status: 500 });
  }
}
