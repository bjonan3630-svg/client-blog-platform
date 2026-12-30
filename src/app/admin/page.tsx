'use client';

import { useState, useEffect } from 'react';

interface DishItem {
  id: number;
  title: string;
  category: string;
  meal_type?: string;
  cuisine?: string;
  main_ingredient?: string;
  prep_time?: string;
  servings?: string;
  price_ugx: number;
  cover_image_url: string;
  published: boolean;
}

interface OrderItem {
  id: number;
  order_ref: string;
  invoice_no?: string | null;
  receipt_no?: string | null;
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

function formatUgPhone(phone: string) {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) return '256' + digits.slice(1);
  if (digits.startsWith('7')) return '256' + digits;
  return digits;
}

export default function ChefAdminPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Recipes');
  const [mealType, setMealType] = useState('Lunch');
  const [cuisine, setCuisine] = useState('African');
  const [mainIngredient, setMainIngredient] = useState('Chicken');
  const [prepTime, setPrepTime] = useState('45 mins');
  const [servings, setServings] = useState('Serves 2');
  const [priceUgx, setPriceUgx] = useState(20000);
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [excerpt, setExcerpt] = useState('');
  const [published, setPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const [dishes, setDishes] = useState<DishItem[]>([]);
  const [priceEdits, setPriceEdits] = useState<Record<number, string>>({});
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [quoteInputs, setQuoteInputs] = useState<Record<number, string>>({});
  const [orderSearch, setOrderSearch] = useState('');

  async function loadDashboardData() {
    const [postsRes, ordersRes] = await Promise.all([
      fetch('/api/posts'),
      fetch('/api/orders'),
    ]);

    if (postsRes.ok) {
      const pData = await postsRes.json();
      const loadedDishes: DishItem[] = pData.posts || [];
      setDishes(loadedDishes);
      const initialPrices: Record<number, string> = {};
      loadedDishes.forEach((d) => {
        initialPrices[d.id] = String(d.price_ugx || 15000);
      });
      setPriceEdits((prev) => ({ ...initialPrices, ...prev }));
    }
    if (ordersRes.ok) {
      const oData = await ordersRes.json();
      const loadedOrders: OrderItem[] = oData.orders || [];
      setOrders(loadedOrders);
      const initialQuotes: Record<number, string> = {};
      loadedOrders.forEach((o) => {
        initialQuotes[o.id] = Number(o.total_ugx) > 0 ? String(o.total_ugx) : '';
      });
      setQuoteInputs((prev) => ({ ...initialQuotes, ...prev }));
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
        meal_type: mealType,
        cuisine,
        main_ingredient: mainIngredient,
        prep_time: prepTime,
        servings,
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

  async function handleUpdateDishPrice(dishId: number) {
    const newPrice = Number(priceEdits[dishId] || 0);
    if (newPrice <= 0) return;

    const res = await fetch('/api/posts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: dishId, price_ugx: newPrice }),
    });
    if (res.ok) {
      await loadDashboardData();
    }
  }

  async function handleToggleDishPublished(dish: DishItem) {
    const res = await fetch('/api/posts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: dish.id, published: !dish.published }),
    });
    if (res.ok) {
      await loadDashboardData();
    }
  }

  async function handleDeleteDish(dish: DishItem) {
    if (typeof window !== 'undefined' && !window.confirm(`Delete "${dish.title}" from the menu?`)) {
      return;
    }

    const res = await fetch('/api/posts', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: dish.id }),
    });
    if (res.ok) {
      await loadDashboardData();
    }
  }

  async function handleSaveQuote(order: OrderItem) {
    const amount = Number(quoteInputs[order.id] || 0);
    if (amount <= 0) return;

    const res = await fetch('/api/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: order.id,
        total_ugx: amount,
        status: 'quoted',
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const generatedInv = data.invoice_no || order.invoice_no || order.order_ref;
      await loadDashboardData();

      const siteOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://workers.dev';
      const payLink = `${siteOrigin}/?order=${generatedInv}`;
      const customerWa = formatUgPhone(order.customer_phone);
      const quoteMsg = encodeURIComponent(
        `Hello ${order.customer_name}! Your quotation / invoice from *Chef's Table & Food Hub* is ready:\n\n• Invoice / Quote No: *${generatedInv}*\n• Details: ${order.items_summary}\n• Quoted Total: *${amount.toLocaleString()} UGX*\n\nTap here to review & pay online (or decline if outside your budget):\n${payLink}`
      );
      const waUrl = 'https://wa.' + `me/${customerWa}?text=${quoteMsg}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    }
  }

  async function handleOrderStatus(order: OrderItem, newStatus: string) {
    const res = await fetch('/api/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: order.id, status: newStatus }),
    });
    if (res.ok) {
      await loadDashboardData();
    }
  }

  function getReceiptWhatsappUrl(order: OrderItem) {
    const customerWa = formatUgPhone(order.customer_phone);
    const dateStr = new Date().toLocaleDateString('en-UG', { dateStyle: 'medium' });
    const receiptNo = order.receipt_no || 'CHF-RCPT-2027-001';
    const invoiceNo = order.invoice_no || order.order_ref;
    const receiptMsg = encodeURIComponent(
      `*OFFICIAL PAYMENT RECEIPT*\n*Chef's Table & Food Hub*\n------------------------\n• Receipt No: *${receiptNo}*\n• Invoice Ref: *${invoiceNo}*\n• Date: ${dateStr}\n• Customer: ${order.customer_name}\n• Delivery / Venue: ${order.delivery_location}\n• Order Details: ${order.items_summary}\n• Amount Paid: *${Number(order.total_ugx).toLocaleString()} UGX*\n• Payment Method: ${order.payment_method}\n• Status: *PAID & CONFIRMED*\n------------------------\nThank you for ordering with us! Your meal preparation is underway.`
    );
    return 'https://wa.' + `me/${customerWa}?text=${receiptMsg}`;
  }

  function getQuoteWhatsappUrl(order: OrderItem) {
    const siteOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://workers.dev';
    const docRef = order.invoice_no || order.order_ref;
    const payLink = `${siteOrigin}/?order=${docRef}`;
    const customerWa = formatUgPhone(order.customer_phone);
    const quoteMsg = encodeURIComponent(
      `Hello ${order.customer_name}! Your quotation / invoice from *Chef's Table & Food Hub* is ready:\n\n• Invoice / Quote No: *${docRef}*\n• Details: ${order.items_summary}\n• Quoted Total: *${Number(order.total_ugx).toLocaleString()} UGX*\n\nTap here to review & pay online (or decline if outside your budget):\n${payLink}`
    );
    return 'https://wa.' + `me/${customerWa}?text=${quoteMsg}`;
  }

  if (!authenticated) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm bg-white p-6 rounded-2xl shadow border border-slate-200 space-y-4">
          <img
            src="/chef-logo-192.png"
            alt="Chef Logo"
            className="w-16 h-16 mx-auto rounded-full bg-white p-1 object-contain border border-amber-500 shadow-sm"
          />
          <h1 className="text-xl font-bold text-center text-slate-900">Chef Kitchen Login</h1>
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
  const totalPaidRevenue = orders
    .filter((o) => ['paid', 'preparing', 'delivered'].includes(o.status))
    .reduce((sum, o) => sum + Number(o.total_ugx || 0), 0);

  const awaitingQuoteCount = orders.filter((o) => o.status === 'awaiting_quote').length;
  const activeKitchenCount = orders.filter((o) => ['paid', 'preparing', 'pending', 'quoted'].includes(o.status)).length;

  const filteredOrders = orders.filter((o) => {
    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    return `${o.invoice_no || ''} ${o.receipt_no || ''} ${o.order_ref} ${o.customer_name} ${o.customer_phone} ${o.items_summary}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8 text-slate-900">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <img
              src="/chef-logo-192.png"
              alt="Chef Logo"
              className="w-12 h-12 rounded-full bg-white p-1 object-contain border border-amber-500 shadow-sm shrink-0"
            />
            <div>
              <h1 className="text-2xl font-extrabold">Chef Kitchen &amp; Orders Dashboard</h1>
              <p className="text-xs text-slate-500">Issue CHF-INV-2027 quotations, confirm payments, and send CHF-RCPT-2027 receipts</p>
            </div>
          </div>
          <a href="/" className="text-sm font-bold text-amber-700 hover:underline">
            View Live Food Hub &rarr;
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-slate-950 text-white rounded-2xl p-5 border-b-4 border-emerald-500 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">Confirmed Paid Revenue</p>
            <p className="text-2xl font-extrabold mt-1">{totalPaidRevenue.toLocaleString()} UGX</p>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-slate-200 border-b-4 border-b-purple-500 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-purple-700">Awaiting Chef Quotation</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{awaitingQuoteCount} Request{awaitingQuoteCount === 1 ? '' : 's'}</p>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-slate-200 border-b-4 border-b-amber-500 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">Active Kitchen Pipeline</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{activeKitchenCount} Order{activeKitchenCount === 1 ? '' : 's'}</p>
          </div>
        </div>

        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Order &amp; Quotation Tracker ({filteredOrders.length})</h2>
              <p className="text-xs text-slate-500">Search by Invoice No (CHF-INV-...), Receipt No, Customer Name, or Phone</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Search CHF-INV-2027-001 or name..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-1.5 text-xs w-56"
              />
              <button
                type="button"
                onClick={loadDashboardData}
                className="text-xs font-semibold bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg"
              >
                Refresh
              </button>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <p className="text-sm text-slate-500">No matching orders found.</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredOrders.map((order) => {
                const printableRef = order.receipt_no || order.invoice_no || order.order_ref;

                return (
                  <div key={order.id} className="py-5 flex flex-col gap-4">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-sm">
                            {order.invoice_no || `#${order.order_ref}`}
                          </span>
                          {order.receipt_no && (
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
                              {order.receipt_no}
                            </span>
                          )}
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                              order.status === 'awaiting_quote'
                                ? 'bg-purple-100 text-purple-900'
                                : order.status === 'quoted'
                                ? 'bg-blue-100 text-blue-900'
                                : order.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-900'
                                : order.status === 'cancelled_by_client'
                                ? 'bg-red-100 text-red-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {order.status.replace(/_/g, ' ').toUpperCase()}
                          </span>
                          <span className="text-xs font-bold text-slate-800">
                            {Number(order.total_ugx) > 0
                              ? `${Number(order.total_ugx).toLocaleString()} UGX (${order.payment_method})`
                              : 'Wait for Quotation'}
                          </span>
                        </div>

                        <p className="text-sm font-medium text-slate-900">{order.items_summary}</p>
                        <p className="text-xs text-slate-600">
                          Customer: <strong>{order.customer_name}</strong> ({order.customer_phone}) &bull; Location: <strong>{order.delivery_location}</strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <a
                          href={`/invoice/${encodeURIComponent(printableRef)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded-lg border border-slate-300"
                        >
                          Print PDF
                        </a>

                        <label className="text-xs font-semibold text-slate-500">Status:</label>
                        <select
                          value={order.status}
                          onChange={(e) => handleOrderStatus(order, e.target.value)}
                          className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold bg-white"
                        >
                          <option value="awaiting_quote">Wait for Quotation</option>
                          <option value="quoted">Quoted (Sent to Client)</option>
                          <option value="pending">Pending Payment</option>
                          <option value="paid">Paid (Confirmed)</option>
                          <option value="preparing">Preparing</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled_by_client">Cancelled by Client</option>
                        </select>
                      </div>
                    </div>

                    {order.status !== 'cancelled_by_client' && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-700">Quote Price (UGX):</span>
                          <input
                            type="number"
                            min={1000}
                            step={500}
                            placeholder="e.g. 150000"
                            value={quoteInputs[order.id] ?? ''}
                            onChange={(e) =>
                              setQuoteInputs((prev) => ({ ...prev, [order.id]: e.target.value }))
                            }
                            className="w-36 border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-xs font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveQuote(order)}
                            className="bg-slate-900 hover:bg-amber-600 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg transition"
                          >
                            Save &amp; Send Quote
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {Number(order.total_ugx) > 0 && order.status !== 'paid' && order.status !== 'delivered' && (
                            <a
                              href={getQuoteWhatsappUrl(order)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                            >
                              Resend Quote Link on WhatsApp
                            </a>
                          )}

                          {(order.status === 'paid' || order.status === 'preparing' || order.status === 'delivered') && (
                            <a
                              href={getReceiptWhatsappUrl(order)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg shadow-sm"
                            >
                              Send Official Receipt on WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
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
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Section Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm bg-white"
              >
                <option value="Recipes">Recipes</option>
                <option value="Cooking">Cooking</option>
                <option value="Culture">Culture</option>
                <option value="Videos">Videos</option>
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Meal Type</label>
              <select
                value={mealType}
                onChange={(e) => setMealType(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm bg-white"
              >
                <option value="Breakfast">Breakfast</option>
                <option value="Lunch">Lunch</option>
                <option value="Dinner">Dinner</option>
                <option value="Appetizers">Appetizers</option>
                <option value="Desserts">Desserts</option>
                <option value="Snacks">Snacks</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Cuisine</label>
              <select
                value={cuisine}
                onChange={(e) => setCuisine(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm bg-white"
              >
                <option value="Mediterranean">Mediterranean</option>
                <option value="Intercontinental">Intercontinental</option>
                <option value="Asian">Asian</option>
                <option value="African">African</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Main Ingredient</label>
              <select
                value={mainIngredient}
                onChange={(e) => setMainIngredient(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm bg-white"
              >
                <option value="Chicken">Chicken</option>
                <option value="Beef">Beef</option>
                <option value="Fish">Fish</option>
                <option value="Pork">Pork</option>
                <option value="Lamb">Lamb</option>
                <option value="Eggs">Eggs</option>
                <option value="Cheese">Cheese</option>
                <option value="Vegetables">Vegetables</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Prep / Delivery Lead Time</label>
              <input
                type="text"
                value={prepTime}
                onChange={(e) => setPrepTime(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
                placeholder="e.g., 45 mins"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Serving Size</label>
              <input
                type="text"
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
                placeholder="e.g., Serves 2"
              />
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

        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <h2 className="text-lg font-bold mb-4">Menu Management ({dishes.length})</h2>
          {dishes.length === 0 ? (
            <p className="text-sm text-slate-500">No dishes added yet. Use the form above to publish your first dish.</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {dishes.map((dish) => (
                <div key={dish.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {dish.cover_image_url && (
                      <img src={dish.cover_image_url} alt={dish.title} className="w-14 h-14 rounded-xl object-cover shrink-0" />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-sm">{dish.title}</p>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                            dish.published
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {dish.published ? 'Live on Menu' : 'Sold Out / Hidden'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {dish.category} &bull; {dish.meal_type || 'Lunch'} &bull; {dish.cuisine || 'African'} &bull; {dish.main_ingredient || 'Chicken'} &bull; {dish.prep_time || '45 mins'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1000}
                        step={500}
                        value={priceEdits[dish.id] ?? dish.price_ugx}
                        onChange={(e) =>
                          setPriceEdits((prev) => ({ ...prev, [dish.id]: e.target.value }))
                        }
                        className="w-28 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => handleUpdateDishPrice(dish.id)}
                        className="bg-slate-900 hover:bg-amber-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition"
                      >
                        Save Price
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleDishPublished(dish)}
                      className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition ${
                        dish.published
                          ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                          : 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                      }`}
                    >
                      {dish.published ? 'Mark Sold Out' : 'Mark Available'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteDish(dish)}
                      className="text-xs font-bold px-3 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
