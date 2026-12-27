import Link from 'next/link';
import { connection } from 'next/server';
import { sql } from '@/lib/db';
import SupportBox from '@/components/SupportBox';

export default async function HomePage() {
  await connection();
  let posts: Record<string, any>[] = [];
  let dbError = '';

  try {
    posts = await sql`
      SELECT id, title, slug, excerpt, category, cover_image_url, is_premium, price_ugx, created_at
      FROM posts
      WHERE published = TRUE
      ORDER BY created_at DESC
    `;
  } catch (err: any) {
    dbError = err?.message || 'Database connection error';
  }

  const paypalHandle = process.env.PAYPAL_ME_HANDLE || 'ClientPayPalHandle';

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-slate-900 text-white border-b-4 border-amber-500">
        <div className="max-w-4xl mx-auto px-4 py-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-amber-400 font-bold">Insights &amp; Stories</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">The Creator Journal</h1>
            <p className="text-sm text-slate-300 mt-1">Articles, guides, and stories built for fast mobile reading.</p>
          </div>
          <Link
            href="/admin"
            className="self-start sm:self-auto text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3.5 py-2 rounded-lg"
          >
            Author Login
          </Link>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {dbError && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-4 mb-6 text-sm">
            <strong>Database Notice:</strong> {dbError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {posts.map((post) => (
            <article
              key={post.id}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
            >
              {post.cover_image_url && (
                <img
                  src={post.cover_image_url}
                  alt={post.title}
                  className="w-full h-44 object-cover"
                />
              )}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 uppercase">
                    <span>{post.category}</span>
                    {post.is_premium && (
                      <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                        Premium &bull; {Number(post.price_ugx).toLocaleString()} UGX
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold mt-1.5 text-slate-900">
                    <Link href={`/blog/${post.slug}`} className="hover:text-amber-700">
                      {post.title}
                    </Link>
                  </h2>
                  {post.excerpt && <p className="text-sm text-slate-600 mt-2 line-clamp-3">{post.excerpt}</p>}
                </div>

                <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100">
                  <span>{new Date(post.created_at).toLocaleDateString('en-UG', { dateStyle: 'medium' })}</span>
                  <Link href={`/blog/${post.slug}`} className="font-semibold text-amber-700 hover:underline">
                    Read Article &rarr;
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>

        {!dbError && posts.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
            <p className="text-slate-600">No articles published yet.</p>
            <Link href="/admin" className="inline-block mt-3 text-sm font-semibold text-amber-700 hover:underline">
              Go to Admin Dashboard to publish your first post &rarr;
            </Link>
          </div>
        )}

        <SupportBox paypalHandle={paypalHandle} />
      </div>
    </main>
  );
}
