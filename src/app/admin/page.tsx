'use client';

import { useState, useEffect } from 'react';

interface DishItem {
  id: number;
  title: string;
  category: string;
  price_ugx: number;
  cover_image_url: string;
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
}

export default function ChefAdminPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Signature Mains');
  const [priceUgx, setPriceUgx] = useState(20000);
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [excerpt, setExcerpt] = useState('');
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

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPhoto(true);
    setMessage('');

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', 'chef_dishes');

    const cloudinaryEndpoint = 'https://api.cloudinary.' + 'com/v1_1/wyho4auo/image/upload';

    try {
      const res = await fetch(cloudinaryEndpoint, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.secure_url) {
        setCoverImageUrl(data.secure_url);
        setMessage('Photo uploaded cleanly!');
      } else {
        setMessage(data.error?.message || 'Photo upload failed—check that chef_dishes preset is Unsigned.');
      }
    } catch {
      setMessage('Network error while uploading photo.');
    } finally {
      setUploadingPhoto(false);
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
        content: excerpt || title,
        cover_image_url: coverImageUrl,
        video_url: videoUrl,
        category,
        is_premium: false,
        price_ugx: Number(priceUgx),
        published,
      }),
    });

    setSaving(false);
    if (res.ok) {
      setMessage('Dish published to live menu!');
      setTitle('');
      setExcerpt('');
      setCoverImageUrl('');
      setVideoUrl('');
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
    if (res.ok) loadDashboardData();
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
            <p className="text-xs text-slate-500">Upload dish photos, share cooking videos, and manage orders</p>
          </div>
          <a href="/" className="text-sm font-bold text-amber-700 hover:underline">
            View Live Food Hub &rarr;
          </a>
        </div>

        {/* Incoming Orders */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Incoming Meal Orders ({orders.length})</h2>
            <button
              type="button"
              onClick={loadDashboardData}
              className="text-xs font-semibold bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg"
            >
              Refresh
            </button>
          </div>

          {orders.length === 0 ? (
            <p className="text-sm text-slate-500">No orders yet. Add a dish below and place a test order on the home page!</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {orders.map((order) => (
                <div key={order.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm">#{order.order_ref}</span>
                      <span className="text-xs font-bold bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">
                        {Number(order.total_ugx).toLocaleString()} UGX &bull; {order.payment_method}
                      </span>
                      <span className="text-xs uppercase font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {order.status}
                      </span>
                    </div>
                    <p className="text-sm font-medium">{order.items_summary}</p>
                    <p className="text-xs text-slate-600">
                      {order.customer_name} ({order.customer_phone}) &bull; {order.delivery_location}
                    </p>
                  </div>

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
              ))}
            </div>
          )}
        </section>

        {/* Add Dish Form with Direct Photo Upload */}
        <form onSubmit={handleAddDish} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
          <h2 className="text-lg font-bold">Add Dish or Cooking Reel</h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Dish Name *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
                placeholder="e.g., Pan-Seared Tilapia in Coconut Curry Sauce"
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
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Upload Dish Photo from Phone/PC
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                disabled={uploadingPhoto}
                className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-amber-100 file:text-amber-900 hover:file:bg-amber-200"
              />
              {uploadingPhoto && <p className="text-xs text-amber-700 mt-1">Uploading photo to Cloudinary...</p>}
            </div>
          </div>

          {coverImageUrl && (
            <div className="flex items-center gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <img src={coverImageUrl} alt="Dish preview" className="w-20 h-20 object-cover rounded-lg" />
              <div className="text-xs text-slate-600 break-all">
                <p className="font-bold text-emerald-700">Photo Ready!</p>
                <p>{coverImageUrl}</p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Cooking Video / Reel Link (Optional — YouTube, TikTok, or Instagram Reel URL)
            </label>
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
              placeholder="Paste YouTube Shorts, TikTok, or Instagram Reel link..."
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Ingredients &amp; Story *</label>
            <textarea
              rows={3}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
              placeholder="Describe the ingredients, sides included, and what makes this dish special..."
              required
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
              Publish to live menu
            </label>

            <button
              type="submit"
              disabled={saving || uploadingPhoto}
              className="bg-slate-900 hover:bg-amber-600 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition"
            >
              {saving ? 'Saving...' : 'Publish Dish'}
            </button>
          </div>

          {message && <p className="text-sm font-semibold text-emerald-700">{message}</p>}
        </form>

        {/* Active Menu */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <h2 className="text-lg font-bold mb-4">Active Menu Items ({dishes.length})</h2>
          <div className="divide-y divide-slate-200">
            {dishes.map((dish) => (
              <div key={dish.id} className="py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {dish.cover_image_url && (
                    <img src={dish.cover_image_url} alt={dish.title} className="w-12 h-12 rounded-lg object-cover" />
                  )}
                  <div>
                    <p className="font-bold text-sm">{dish.title}</p>
                    <p className="text-xs text-slate-500">
                      {dish.category} &bull; {Number(dish.price_ugx || 15000).toLocaleString()} UGX
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-700">Live</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
