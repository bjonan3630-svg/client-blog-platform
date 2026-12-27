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
      SELECT id, title, slug, excerpt, category, cover_image_url, is_premium, price_ugx, published, created_at
      FROM posts
      ORDER BY created_at DESC
    `;
    return NextResponse.json({ posts });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch posts' }, { status: 500 });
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
    const { title, excerpt, content, cover_image_url, category, is_premium, price_ugx, published } = body;

    if (!title || !content) {
      return NextResponse.json({ error: 'Title and content are required' }, { status: 400 });
    }

    const slug = `${slugify(title)}-${Date.now().toString().slice(-4)}`;

    const result = await sql`
      INSERT INTO posts (title, slug, excerpt, content, cover_image_url, category, is_premium, price_ugx, published)
      VALUES (
        ${title},
        ${slug},
        ${excerpt || ''},
        ${content},
        ${cover_image_url || ''},
        ${category || 'General'},
        ${Boolean(is_premium)},
        ${Number(price_ugx) || 0},
        ${Boolean(published)}
      )
      RETURNING id, slug
    `;

    return NextResponse.json({ success: true, post: result[0] });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to create post' }, { status: 500 });
  }
}
