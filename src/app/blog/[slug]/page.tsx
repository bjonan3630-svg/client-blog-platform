import Link from 'next/link';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import { sql } from '@/lib/db';
import SupportBox from '@/components/SupportBox';

import { connection } from 'next/server';

export default async function ArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tx_ref?: string }>;
}) {
  await connection();
  await connection();
  const { slug } = await params;
  const { tx_ref } = await searchParams;

  const rows = await sql`
    SELECT id, title, slug, excerpt, content, category, cover_image_url, is_premium, price_ugx, created_at
    FROM posts
    WHERE slug = ${slug} AND published = TRUE
    LIMIT 1
  `;

  const post = rows[0];
  if (!post) notFound();

  let unlocked = !post.is_premium;
  if (post.is_premium && tx_ref) {
    const paidRows = await sql`
      SELECT id FROM payments
      WHERE tx_ref = ${tx_ref} AND post_id = ${post.id} AND status = 'successful'
      LIMIT 1
    `;
    if (paidRows.length > 0) unlocked = true;
  }

  const paypalHandle = process.env.PAYPAL_ME_HANDLE || 'ClientPayPalHandle';
  const shareText = encodeURIComponent(`Read "${post.title}"`);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <nav className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="text-sm font-semibold text-slate-700 hover:text-amber-700">
            &larr; All Articles
          </Link>
          <a
            href={`https://wa.me/?text=${shareText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg"
          >
            Share on WhatsApp
          </a>
        </div>
      </nav>

      <article className="max-w-3xl mx-auto px-4 py-8">
        <div className="space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-700">{post.category}</span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 leading-tight">{post.title}</h1>
          <p className="text-xs text-slate-500">
            Published {new Date(post.created_at).toLocaleDateString('en-UG', { dateStyle: 'long' })}
          </p>
        </div>

        {post.cover_image_url && (
          <img
            src={post.cover_image_url}
            alt={post.title}
            className="w-full max-h-96 object-cover rounded-2xl my-6 border border-slate-200"
          />
        )}

        {unlocked ? (
          <div className="prose prose-slate max-w-none mt-6 whitespace-pre-line leading-relaxed text-slate-800">
            {post.content}
          </div>
        ) : (
          <div className="mt-6">
            <p className="text-slate-700 leading-relaxed">
              {post.excerpt || post.content.slice(0, 260)}...
            </p>
            <SupportBox
              paypalHandle={paypalHandle}
              postId={post.id}
              postSlug={post.slug}
              isPremiumUnlock={true}
              defaultAmountUgx={Number(post.price_ugx) || 5000}
            />
          </div>
        )}

        {unlocked && (
          <SupportBox
            paypalHandle={paypalHandle}
            postId={post.id}
            postSlug={post.slug}
          />
        )}
      </article>
    </main>
  );
}
