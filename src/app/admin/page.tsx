'use client';

import { useState, useEffect } from 'react';

interface DishItem {
  id: number;
  title: string;
  category: string;
  price_ugx: number;
  published: boolean;
}

interface OrderItem {
  id: number;
  order_ref: string;
  customer_name: string;
  customer_phone: string;
  delivery_location: string;
  items_summary: string;
  total_ugx: number;
  payment_method: string;
  status: string;
  notes: string;
  created_at: string;
}

export default function ChefAdminPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Signature Mains');
  const [priceUgx, setPriceUgx] = useState(20000);
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [published, setPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const [dishes, setDishes] = useState<DishItem[]>([]);
  const [orders, setOrders] = useState<OrderItem[]>([]);

  async function loadDashboardData() {
    const [postsRes, ordersRes] = await Promise.all([
      fetch('/api/posts'),
      fetch('/api/orders'),
    ]);

    if (postsRes.ok) {
      const pData = await postsRes.json();
      setDishes(pData.posts || []);
    }
    if (ordersRes.ok) {
      const oData = await ordersRes.json();
      setOrders(oData.orders || []);
    }
  }

  useEffect(() => {
    loadDashboardData();
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      setAuthenticated(true);
      loadDashboardData();
    } else {
      setAuthError('Wrong password. Check ADMIN_PASSWORD in Cloudflare settings.');
    }
  }

  async function handleAddDish(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage('');

    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        excerpt,
        content: content || excerpt || title,
        cover_image_url: coverImageUrl,
        category,
        is_premium: false,
        price_ugx: Number(priceUgx),
        published,
      }),
    });

    setSaving(false);
    if (res.ok) {
      setMessage('Dish added to live menu!');
      setTitle('');
      setExcerpt('');
      setContent('');
      setCoverImageUrl('');
      loadDashboardData();
    } else {
      const err = await res.json();
      setMessage(err.error || 'Error saving dish');
    }
  }

  async function handleOrderStatus(id: number, status: string) {
    const res = await fetch('/api/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      loadDashboardData();
    }
  }

  if (!authenticated) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm bg-white p-6 rounded-2xl shadow border border-slate-200 space-y-4">
          <h1 className="text-xl font-bold text-slate-900">Chef Kitchen Login</h1>
          <input
            type="password"
            placeholder="Enter chef password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-slate-900"
            required
          />
          {authError && <p className="text-sm text-red-600">{authError}</p>}
          <button type="submit" className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 rounded-xl">
            Open Kitchen Dashboard
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8 text-slate-900">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold">Chef Kitchen &amp; Orders Dashboard</h1>
            <p className="text-xs text-slate-500">Manage today&apos;s menu and track incoming meal orders</p>
          </div>
          <a href="/" className="text-sm font-bold text-amber-700 hover:underline">
            View Live Food Hub &rarr;
          </a>
        </div>

        {/* Incoming Orders Section */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Incoming Meal Orders ({orders.length})</h2>
            <button
              type="button"
              onClick={loadDashboardData}
              className="text-xs font-semibold bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg"
            >
              Refresh Orders
            </button>
          </div>

          {orders.length === 0 ? (
            <p className="text-sm text-slate-500">No customer orders yet. Place a test order on the home page to see it here!</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {orders.map((order) => (
                <div key={order.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">#{order.order_ref}</span>
                      <span className="text-xs font-bold bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">
                        {Number(order.total_ugx).toLocaleString()} UGX &bull; {order.payment_method}
                      </span>
                      <span className="text-xs uppercase font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {order.status}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-800">{order.items_summary}</p>
                    <p className="text-xs text-slate-600">
                      Customer: <strong>{order.customer_name}</strong> ({order.customer_phone}) &bull; Delivery: <strong>{order.delivery_location}</strong>
                    </p>
                    {order.notes && <p className="text-xs text-amber-800">Note: {order.notes}</p>}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={order.status}
                      onChange={(e) => handleOrderStatus(order.id, e.target.value)}
                      className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-white"
                    >
                      <option value="pending">Pending</option>
                      <option value="paid">Paid</option>
                      <option value="preparing">Preparing</option>
                      <option value="delivered">Delivered</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Add New Menu Dish Form */}
        <form onSubmit={handleAddDish} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
          <h2 className="text-lg font-bold">Add Dish to Menu</h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Dish Name *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
                placeholder="e.g., Charcoal Grilled Tilapia with Plantain & Kachumbari"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Price (UGX) *</label>
              <input
                type="number"
                min={1000}
                step={500}
                value={priceUgx}
                onChange={(e) => setPriceUgx(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Menu Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm bg-white"
              >
                <option value="Signature Mains">Signature Mains</option>
                <option value="Grills & Muchomo">Grills &amp; Muchomo</option>
                <option value="Local Classics">Local Classics</option>
                <option value="Party & Catering Platters">Party &amp; Catering Platters</option>
                <option value="Sides & Fresh Juices">Sides &amp; Fresh Juices</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Food Photo URL (Optional)</label>
              <input
                type="url"
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
                placeholder="Paste direct photo link..."
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Ingredients &amp; Description *</label>
            <textarea
              rows={3}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
              placeholder="Describe portion size, sides included, spice level..."
              required
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
              Available on live menu immediately
            </label>

            <button
              type="submit"
              disabled={saving}
              className="bg-slate-900 hover:bg-amber-600 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition"
            >
              {saving ? 'Saving...' : 'Add Dish to Menu'}
            </button>
          </div>

          {message && <p className="text-sm font-semibold text-emerald-700">{message}</p>}
        </form>

        {/* Current Menu Items */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <h2 className="text-lg font-bold mb-4">Active Menu Items ({dishes.length})</h2>
          <div className="divide-y divide-slate-200">
            {dishes.map((dish) => (
              <div key={dish.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm">{dish.title}</p>
                  <p className="text-xs text-slate-500">
                    {dish.category} &bull; {Number(dish.price_ugx || 15000).toLocaleString()} UGX
                  </p>
                </div>
                <span className="text-xs font-semibold text-emerald-700">
                  {dish.published ? 'Live' : 'Hidden'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
