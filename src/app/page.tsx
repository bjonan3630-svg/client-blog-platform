import Link from 'next/link';
import { connection } from 'next/server';
import { sql } from '@/lib/db';
import MenuOrderHub, { Dish, ReviewItem } from '@/components/MenuOrderHub';

interface DishWithVideo extends Dish {
  video_url?: string | null;
}

export default async function HomePage() {
  await connection();
  let dishes: DishWithVideo[] = [];
  let reviews: ReviewItem[] = [];
  let dbError = '';

  try {
    const rows = await sql`
      SELECT id, title, slug, excerpt, content, category, meal_type, cuisine, main_ingredient,
             prep_time, servings, cover_image_url, video_url, price_ugx
      FROM posts
      WHERE published = TRUE
      ORDER BY created_at DESC
    `;
    dishes = rows as DishWithVideo[];

    const revRows = await sql`
      SELECT id, receipt_no, customer_name, rating, comment, created_at
      FROM reviews
      ORDER BY created_at DESC
      LIMIT 6
    `;
    reviews = revRows as ReviewItem[];
  } catch (err: unknown) {
    dbError = err instanceof Error ? err.message : 'Database connection error';
  }

  const videoDishes = dishes.filter((d) => d.video_url && d.video_url.trim().length > 0);
  const paypalHandle = process.env.PAYPAL_ME_HANDLE || 'ClientPayPalHandle';
  const chefWhatsapp = process.env.CHEF_WHATSAPP || '256700000000';

  return (
    <main className="min-h-screen bg-[#faf8f5] text-slate-900">
      <header className="bg-slate-950 text-white border-b-4 border-amber-500">
        <div className="max-w-5xl mx-auto px-4 py-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-center gap-4 sm:gap-5 max-w-2xl">
            <img
              src="/chef-logo-512.png"
              alt="Chef's Table & Food Hub Logo"
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white p-1.5 object-contain border-2 border-amber-500 shadow-md shrink-0"
            />
            <div className="space-y-1.5">
              <span className="inline-block text-[11px] uppercase tracking-widest text-amber-400 font-bold bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
                Private Chef &bull; Fresh Meals &bull; Event Catering
              </span>
              <h1 className="text-2xl sm:text-4xl font-serif font-extrabold tracking-tight">
                Chef&apos;s Table &amp; Food Hub
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin"
              className="text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 px-4 py-2.5 rounded-xl"
            >
              Chef Kitchen Login
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-8 space-y-10">
        {dbError && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-4 text-sm">
            <strong>Kitchen Notice:</strong> {dbError}
          </div>
        )}

        {videoDishes.length > 0 && (
          <section id="kitchen-videos" className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h2 className="text-xl font-serif font-extrabold uppercase tracking-wide text-slate-900">
                What to Watch &bull; In the Kitchen
              </h2>
              <span className="text-xs font-bold text-amber-700">Cooking Reels</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {videoDishes.slice(0, 3).map((vid) => (
                <a
                  key={vid.id}
                  href={vid.video_url || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group bg-slate-900 rounded-2xl overflow-hidden shadow-sm border border-slate-800 flex flex-col"
                >
                  <div className="relative h-44 bg-slate-800">
                    {vid.cover_image_url && (
                      <img
                        src={vid.cover_image_url}
                        alt={vid.title}
                        className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition"
                      />
                    )}
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="w-12 h-12 rounded-full bg-amber-600/95 text-white flex items-center justify-center font-bold shadow-lg">
                        &#9654;
                      </span>
                    </span>
                  </div>
                  <div className="p-4 text-white">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">Watch Reel</p>
                    <h3 className="text-sm font-bold mt-1 line-clamp-2 group-hover:text-amber-300">
                      {vid.title}
                    </h3>
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}

        {!dbError && (
          <MenuOrderHub
            dishes={dishes}
            initialReviews={reviews}
            paypalHandle={paypalHandle}
            chefWhatsapp={chefWhatsapp}
          />
        )}

        {/* About the Chef & Culinary Credentials */}
        <section className="bg-slate-950 text-white rounded-3xl p-6 sm:p-8 border border-slate-800 flex flex-col md:flex-row items-center gap-6">
          <img
            src="/chef-logo-512.png"
            alt="Executive Chef Emblem"
            className="w-24 h-24 rounded-full bg-white p-2 object-contain border-2 border-amber-500 shrink-0"
          />
          <div className="space-y-2 text-center md:text-left">
            <span className="text-xs font-extrabold uppercase tracking-widest text-amber-400">
              Meet the Executive Chef
            </span>
            <h2 className="text-2xl font-serif font-extrabold">
              Crafted Fresh to Order &bull; Private Dining &amp; Bespoke Catering
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Every dish at Chef&apos;s Table &amp; Food Hub is prepared from scratch using fresh local produce, prime cuts, and authentic global spices. From everyday family lunches to full-service corporate luncheons, introductions, and private dinners up to 300+ guests, we bring restaurant-grade plating directly to your table.
            </p>
            <div className="flex flex-wrap justify-center md:justify-start gap-2 pt-1 text-[11px] font-bold text-amber-300">
              <span className="bg-white/10 px-3 py-1 rounded-full">&#10003; Fresh Daily Ingredients</span>
              <span className="bg-white/10 px-3 py-1 rounded-full">&#10003; Strict Kitchen Hygiene Standards</span>
              <span className="bg-white/10 px-3 py-1 rounded-full">&#10003; Custom Dietary &amp; Event Menus</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
