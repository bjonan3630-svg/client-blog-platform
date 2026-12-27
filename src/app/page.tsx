import Link from 'next/link';
import { connection } from 'next/server';
import { sql } from '@/lib/db';
import MenuOrderHub, { Dish } from '@/components/MenuOrderHub';

export default async function HomePage() {
  await connection();
  let dishes: Dish[] = [];
  let dbError = '';

  try {
    const rows = await sql`
      SELECT id, title, slug, excerpt, content, category, cover_image_url, price_ugx
      FROM posts
      WHERE published = TRUE
      ORDER BY created_at DESC
    `;
    dishes = rows as Dish[];
  } catch (err: unknown) {
    dbError = err instanceof Error ? err.message : 'Database connection error';
  }

  const paypalHandle = process.env.PAYPAL_ME_HANDLE || 'ClientPayPalHandle';
  const chefWhatsapp = process.env.CHEF_WHATSAPP || '256700000000';

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-slate-900 text-white border-b-4 border-amber-500">
        <div className="max-w-5xl mx-auto px-4 py-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-block text-xs uppercase tracking-widest text-amber-400 font-bold bg-amber-500/10 border border-amber-500/30 px-3 py-1 rounded-full">
              Private Chef &bull; Daily Meals &bull; Event Catering
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Chef&apos;s Kitchen &amp; Food Hub
            </h1>
            <p className="text-sm sm:text-base text-slate-300">
              Freshly cooked local and continental dishes delivered hot to your door. Order online with MTN MoMo, Airtel Money, PayPal, or Cash on Delivery.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#order-tray"
              className="text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white px-4 py-2.5 rounded-xl transition"
            >
              View Order Tray
            </a>
            <Link
              href="/admin"
              className="text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 px-4 py-2.5 rounded-xl"
            >
              Chef Kitchen Login
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {dbError && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-4 mb-6 text-sm">
            <strong>Kitchen Notice:</strong> {dbError}
          </div>
        )}

        {!dbError && dishes.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Today&apos;s Menu is Being Updated</h2>
            <p className="text-sm text-slate-600">
              Log into the Chef Kitchen Dashboard to add your signature dishes, prices, and photos.
            </p>
            <Link
              href="/admin"
              className="inline-block mt-2 bg-amber-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl"
            >
              Open Chef Dashboard &rarr;
            </Link>
          </div>
        ) : (
          <MenuOrderHub
            dishes={dishes}
            paypalHandle={paypalHandle}
            chefWhatsapp={chefWhatsapp}
          />
        )}
      </div>
    </main>
  );
}
