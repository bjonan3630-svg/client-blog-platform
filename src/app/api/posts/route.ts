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
             cover_image_url, video_url, is_premium, price_ugx, published, created_at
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
  const session = cookieStore.get('admin_session');

  if (session?.value !== 'authenticated') {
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
        category, meal_type, cuisine, main_ingredient, is_premium, price_ugx, published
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
