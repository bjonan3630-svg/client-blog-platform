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
  payment_status?: string;
  notes: string;
  created_at: string;
}

interface PantryItem {
  id: number;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  unit_cost_ugx: number;
  reorder_level: number;
  updated_at: string;
}

interface ReviewItem {
  id: number;
  customer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

type AdminScreen = 'KITCHEN' | 'FINANCE' | 'ORDERS_BOARD' | 'FOOD_MGMT' | 'REVIEWS' | 'WEBSITE';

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

  const [activeScreen, setActiveScreen] = useState<AdminScreen>('ORDERS_BOARD');
  const [kitchenFilter, setKitchenFilter] = useState<'ALL' | 'IN_QUEUE' | 'COOKING' | 'READY'>('ALL');
  const [foodSubTab, setFoodSubTab] = useState<'FOOD_STORE' | 'MENU_ENTRIES'>('FOOD_STORE');
  const [storeIngredientFilter, setStoreIngredientFilter] = useState<string>('ALL');
  const [foodSearch, setFoodSearch] = useState('');
  const [websiteStatus, setWebsiteStatus] = useState<'online' | 'paused'>('online');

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
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [quoteInputs, setQuoteInputs] = useState<Record<number, string>>({});
  const [orderSearch, setOrderSearch] = useState('');
  const [boardStatusFilter, setBoardStatusFilter] = useState<string>('ALL');

  const [pantryItems, setPantryItems] = useState<PantryItem[]>([]);
  const [pantryName, setPantryName] = useState('');
  const [pantryCategory, setPantryCategory] = useState('Vegetables');
  const [pantryQty, setPantryQty] = useState(10);
  const [pantryUnit, setPantryUnit] = useState('kg');
  const [pantryCost, setPantryCost] = useState(5000);
  const [pantryReorder] = useState(2);
  const [savingPantry, setSavingPantry] = useState(false);

  async function loadDashboardData() {
    const [postsRes, ordersRes, settingsRes, pantryRes, reviewsRes] = await Promise.all([
      fetch('/api/posts'),
      fetch('/api/orders'),
      fetch('/api/settings'),
      fetch('/api/pantry'),
      fetch('/api/reviews'),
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
    if (settingsRes.ok) {
      const sData = await settingsRes.json();
      if (sData.website_status === 'paused' || sData.website_status === 'online') {
        setWebsiteStatus(sData.website_status);
      }
    }
    if (pantryRes.ok) {
      const panData = await pantryRes.json();
      setPantryItems(panData.items || []);
    }
    if (reviewsRes.ok) {
      const revData = await reviewsRes.json();
      setReviews(revData.reviews || []);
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

  async function handleToggleWebsiteStatus() {
    const nextStatus = websiteStatus === 'online' ? 'paused' : 'online';
    setWebsiteStatus(nextStatus);
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ website_status: nextStatus }),
    });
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
    if (res.ok) await loadDashboardData();
  }

  async function handleToggleDishPublished(dish: DishItem) {
    const res = await fetch('/api/posts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: dish.id, published: !dish.published }),
    });
    if (res.ok) await loadDashboardData();
  }

  async function handleDeleteDish(dish: DishItem) {
    if (typeof window !== 'undefined' && !window.confirm(`Delete "${dish.title}" from the menu?`)) return;
    const res = await fetch('/api/posts', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: dish.id }),
    });
    if (res.ok) await loadDashboardData();
  }

  async function handleAddPantryItem(e: React.FormEvent) {
    e.preventDefault();
    if (!pantryName.trim()) return;
    setSavingPantry(true);
    const res = await fetch('/api/pantry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: pantryName,
        category: pantryCategory,
        quantity: Number(pantryQty),
        unit: pantryUnit,
        unit_cost_ugx: Number(pantryCost),
        reorder_level: Number(pantryReorder),
      }),
    });
    setSavingPantry(false);
    if (res.ok) {
      setPantryName('');
      await loadDashboardData();
    }
  }

  async function handleAdjustPantryStock(item: PantryItem, delta: number) {
    const nextQty = Math.max(0, Number(item.quantity) + delta);
    const res = await fetch('/api/pantry', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: item.id,
        quantity: nextQty,
        unit_cost_ugx: item.unit_cost_ugx,
      }),
    });
    if (res.ok) await loadDashboardData();
  }

  async function handleDeletePantryItem(item: PantryItem) {
    if (typeof window !== 'undefined' && !window.confirm(`Remove "${item.name}" from pantry?`)) return;
    const res = await fetch('/api/pantry', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id }),
    });
    if (res.ok) await loadDashboardData();
  }

  async function handleDeleteReview(rev: ReviewItem) {
    if (typeof window !== 'undefined' && !window.confirm(`Delete review from "${rev.customer_name}"?`)) return;
    const res = await fetch('/api/reviews', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: rev.id }),
    });
    if (res.ok) await loadDashboardData();
  }

  async function handleSaveQuote(order: OrderItem) {
    const amount = Number(quoteInputs[order.id] || 0);
    if (amount <= 0) return;

    const res = await fetch('/api/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: order.id, total_ugx: amount, status: 'quoted' }),
    });

    if (res.ok) {
      const data = await res.json();
      const generatedInv = data.invoice_no || order.invoice_no || order.order_ref;
      await loadDashboardData();

      const siteOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://workers.dev';
      const payLink = `${siteOrigin}/?order=${generatedInv}`;
      const customerWa = formatUgPhone(order.customer_phone);
      const quoteMsg = encodeURIComponent(
        `Hello ${order.customer_name}! Your order/quotation from *Chef's Table & Food Hub* is accepted and ready for payment:\n\n• Invoice / Order No: *${generatedInv}*\n• Details: ${order.items_summary}\n• Total Due: *${amount.toLocaleString()} UGX*\n\nTap here to complete payment online so the kitchen can begin cooking:\n${payLink}`
      );
      window.open('https://wa.' + `me/${customerWa}?text=${quoteMsg}`, '_blank', 'noopener,noreferrer');
    }
  }

  async function handleOrderUpdate(orderId: number, updates: { status?: string; payment_status?: string }) {
    const res = await fetch('/api/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: orderId, ...updates }),
    });
    if (res.ok) await loadDashboardData();
  }

  function getReceiptWhatsappUrl(order: OrderItem) {
    const customerWa = formatUgPhone(order.customer_phone);
    const dateStr = new Date().toLocaleDateString('en-UG', { dateStyle: 'medium' });
    const receiptNo = order.receipt_no || 'CHF-RCPT-2027-001';
    const invoiceNo = order.invoice_no || order.order_ref;
    const receiptMsg = encodeURIComponent(
      `*OFFICIAL PAYMENT RECEIPT*\n*Chef's Table & Food Hub*\n------------------------\n• Receipt No: *${receiptNo}*\n• Invoice Ref: *${invoiceNo}*\n• Date: ${dateStr}\n• Customer: ${order.customer_name}\n• Location: ${order.delivery_location}\n• Order: ${order.items_summary}\n• Amount Paid: *${Number(order.total_ugx).toLocaleString()} UGX*\n• Status: *PAID & CONFIRMED*\n------------------------\nThank you for ordering with us! Your meal is now in the kitchen.`
    );
    return 'https://wa.' + `me/${customerWa}?text=${receiptMsg}`;
  }

  function getQuoteWhatsappUrl(order: OrderItem) {
    const siteOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://workers.dev';
    const docRef = order.invoice_no || order.order_ref;
    const payLink = `${siteOrigin}/?order=${docRef}`;
    const customerWa = formatUgPhone(order.customer_phone);
    const quoteMsg = encodeURIComponent(
      `Hello ${order.customer_name}! Your order (${docRef}) from *Chef's Table & Food Hub* has been accepted:\n\n• Details: ${order.items_summary}\n• Total Due: *${Number(order.total_ugx).toLocaleString()} UGX*\n\nPlease complete payment here so our kitchen can start preparing your meal:\n${payLink}`
    );
    return 'https://wa.' + `me/${customerWa}?text=${quoteMsg}`;
  }

  if (!authenticated) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm bg-white p-7 rounded-2xl shadow-md border border-slate-200 space-y-4">
          <img src="/chef-logo-192.png" alt="Chef Logo" className="w-16 h-16 mx-auto rounded-full bg-white p-1 object-contain border border-amber-500" />
          <h1 className="text-xl font-bold text-center text-slate-900">Chef Kitchen Console</h1>
          <input
            type="password"
            placeholder="Enter chef password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-slate-900 text-sm"
            required
          />
          {authError && <p className="text-xs text-red-600 font-medium">{authError}</p>}
          <button type="submit" className="w-full bg-slate-900 hover:bg-amber-600 text-white font-bold py-2.5 rounded-xl text-sm transition">
            Sign In to Kitchen
          </button>
        </form>
      </main>
    );
  }
  const isPaidOrder = (o: OrderItem) =>
    o.payment_status === 'Paid' || ['open', 'in_transit', 'paid', 'preparing', 'delivered'].includes(o.status);

  // Only Paid / Open orders open a ticket in the Kitchen!
  const kitchenOrders = orders.filter(
    (o) => isPaidOrder(o) && !['delivered', 'cancelled', 'cancelled_by_client', 'flagged'].includes(o.status)
  );
  const inQueueCount = kitchenOrders.filter((o) => o.status === 'open' || o.status === 'paid').length;
  const cookingCount = kitchenOrders.filter((o) => o.status === 'preparing').length;
  const readyCount = kitchenOrders.filter((o) => o.status === 'in_transit').length;

  const visibleKitchenTickets = kitchenOrders.filter((o) => {
    if (kitchenFilter === 'IN_QUEUE') return o.status === 'open' || o.status === 'paid';
    if (kitchenFilter === 'COOKING') return o.status === 'preparing';
    if (kitchenFilter === 'READY') return o.status === 'in_transit';
    return true;
  });

  const totalPaidRevenue = orders.filter(isPaidOrder).reduce((sum, o) => sum + Number(o.total_ugx || 0), 0);
  const unpaidReceivables = orders
    .filter((o) => !isPaidOrder(o) && !['cancelled', 'cancelled_by_client'].includes(o.status))
    .reduce((sum, o) => sum + Number(o.total_ugx || 0), 0);

  const filteredBoardOrders = orders.filter((o) => {
    if (boardStatusFilter === 'waiting' && !['waiting', 'pending', 'awaiting_quote', 'quoted'].includes(o.status)) return false;
    if (boardStatusFilter === 'open' && !['open', 'preparing', 'paid'].includes(o.status)) return false;
    if (boardStatusFilter !== 'ALL' && boardStatusFilter !== 'waiting' && boardStatusFilter !== 'open' && o.status !== boardStatusFilter) return false;

    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    return `${o.invoice_no || ''} ${o.receipt_no || ''} ${o.order_ref} ${o.customer_name} ${o.customer_phone} ${o.items_summary}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="min-h-screen bg-[#f5f6f8] text-slate-900 flex flex-col lg:flex-row">
      {/* Left Sidebar Navigation */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex flex-col justify-between shrink-0">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2.5">
              <img src="/chef-logo-192.png" alt="Chef Logo" className="w-9 h-9 rounded-full border border-amber-500 p-0.5 bg-white" />
              <div>
                <p className="font-extrabold text-sm leading-tight">Chef&apos;s Hub</p>
                <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" /> Kitchen Console
                </p>
              </div>
            </div>
            <button type="button" onClick={loadDashboardData} className="text-[11px] font-bold text-slate-500 hover:text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg">
              Sync
            </button>
          </div>

          <div className="space-y-1">
            <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Operations</p>

            <button
              type="button"
              onClick={() => setActiveScreen('ORDERS_BOARD')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                activeScreen === 'ORDERS_BOARD' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>Orders Board</span>
              <span className="bg-purple-100 text-purple-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full">{orders.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveScreen('KITCHEN')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                activeScreen === 'KITCHEN' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>Orders in the Kitchen</span>
              <span className="bg-red-500 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">{kitchenOrders.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveScreen('FINANCE')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                activeScreen === 'FINANCE' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>Finance / Accounts</span>
              <span className="text-[10px] font-bold text-emerald-600">UGX</span>
            </button>
          </div>

          <div className="space-y-1">
            <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Manage</p>

            <button
              type="button"
              onClick={() => setActiveScreen('FOOD_MGMT')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                activeScreen === 'FOOD_MGMT' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>Food Management</span>
              <span className="text-[10px] font-bold text-slate-400">{dishes.length}</span>
            </button>
          </div>

          <div className="space-y-1">
            <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Channels</p>

            <button
              type="button"
              onClick={() => setActiveScreen('WEBSITE')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                activeScreen === 'WEBSITE' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>Website</span>
              <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${websiteStatus === 'online' ? 'text-emerald-600' : 'text-slate-400'}`}>
                <span className={`w-2 h-2 rounded-full ${websiteStatus === 'online' ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                {websiteStatus === 'online' ? 'Online' : 'Paused'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveScreen('REVIEWS')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                activeScreen === 'REVIEWS' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>Client Reviews</span>
              <span className="bg-amber-100 text-amber-900 text-[10px] font-extrabold px-2 py-0.5 rounded-full">{reviews.length}</span>
            </button>
          </div>
        </div>

        <div className="pt-4 mt-6 border-t border-slate-100">
          <a href="/" target="_blank" rel="noopener noreferrer" className="block text-center text-xs font-bold text-amber-700 hover:underline py-1.5">
            Open Live Storefront &rarr;
          </a>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto">
        {/* SCREEN 1: ORDERS IN THE KITCHEN (Paid / Open Tickets Only) */}
        {activeScreen === 'KITCHEN' && (
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900">Orders in the Kitchen</h1>
                <p className="text-xs text-slate-500">{kitchenOrders.length} paid kitchen tickets &bull; Unpaid orders wait on the Orders Board first</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: 'ALL', label: `All Tickets (${kitchenOrders.length})` },
                  { key: 'IN_QUEUE', label: `Open / Queue (${inQueueCount})` },
                  { key: 'COOKING', label: `Cooking (${cookingCount})` },
                  { key: 'READY', label: `In Transit (${readyCount})` },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setKitchenFilter(tab.key as typeof kitchenFilter)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                      kitchenFilter === tab.key ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-600">Open / In Queue</p>
                <p className="text-3xl font-extrabold text-slate-900 mt-1">{inQueueCount}</p>
                <p className="text-xs text-slate-500 mt-1">Paid tickets ready to start cooking</p>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600">Cooking Now</p>
                <p className="text-3xl font-extrabold text-slate-900 mt-1">{cookingCount}</p>
                <p className="text-xs text-slate-500 mt-1">Active on stove &amp; plating</p>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600">In Transit</p>
                <p className="text-3xl font-extrabold text-slate-900 mt-1">{readyCount}</p>
                <p className="text-xs text-slate-500 mt-1">Dispatched for customer delivery</p>
              </div>
            </div>

            {visibleKitchenTickets.length === 0 ? (
              <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center text-sm text-slate-500">
                No paid kitchen tickets right now. Accept waiting orders on the <strong>Orders Board</strong> and mark them <strong>Paid</strong> to open tickets here.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {visibleKitchenTickets.map((order) => {
                  const isCooking = order.status === 'preparing';
                  const isReady = order.status === 'in_transit';
                  const ticketRef = order.receipt_no || order.invoice_no || `#${order.order_ref}`;

                  return (
                    <div
                      key={order.id}
                      className={`bg-white rounded-2xl border-2 p-5 shadow-2xs flex flex-col justify-between space-y-4 ${
                        isReady ? 'border-emerald-400' : isCooking ? 'border-amber-400' : 'border-blue-300'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                          <div>
                            <p className="font-extrabold text-base text-slate-900">{ticketRef}</p>
                            <p className="text-xs text-slate-500 font-medium">
                              {order.customer_name} &bull; {order.delivery_location}
                            </p>
                          </div>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                              isReady
                                ? 'bg-emerald-100 text-emerald-800'
                                : isCooking
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {isReady ? 'In Transit' : isCooking ? 'Cooking' : 'Open Ticket'}
                          </span>
                        </div>

                        <p className="text-sm font-semibold text-slate-800 leading-relaxed">{order.items_summary}</p>
                        {order.notes && (
                          <p className="text-xs bg-amber-50 text-amber-900 border border-amber-200 rounded-lg px-3 py-2">
                            Note: {order.notes}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-emerald-600">● Paid</span>

                        {!isCooking && !isReady && (
                          <button
                            type="button"
                            onClick={() => handleOrderUpdate(order.id, { status: 'preparing' })}
                            className="bg-slate-900 hover:bg-amber-600 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
                          >
                            Start Cooking
                          </button>
                        )}
                        {isCooking && (
                          <button
                            type="button"
                            onClick={() => handleOrderUpdate(order.id, { status: 'in_transit' })}
                            className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
                          >
                            Dispatch (In Transit)
                          </button>
                        )}
                        {isReady && (
                          <button
                            type="button"
                            onClick={() => handleOrderUpdate(order.id, { status: 'delivered' })}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
                          >
                            Mark Delivered
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SCREEN 2: FINANCE / ACCOUNTS */}
        {activeScreen === 'FINANCE' && (
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="bg-[#0d0f12] text-white rounded-3xl p-6 sm:p-8 shadow-lg space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-400">Your Total Confirmed Revenue</p>
                  <p className="text-3xl sm:text-5xl font-extrabold tracking-tight mt-1">
                    {totalPaidRevenue.toLocaleString()} <span className="text-xl text-amber-400">UGX</span>
                  </p>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-2xl px-5 py-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">Pending Quotations &amp; Unpaid</p>
                  <p className="text-xl font-extrabold text-amber-300 mt-0.5">{unpaidReceivables.toLocaleString()} UGX</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-gradient-to-br from-emerald-900/60 to-slate-900 border border-emerald-700/40 rounded-2xl p-4">
                  <p className="text-xs font-bold text-emerald-300">Paid Receipts Issued</p>
                  <p className="text-2xl font-extrabold mt-1">{orders.filter((o) => o.receipt_no).length}</p>
                  <p className="text-[11px] text-slate-400 mt-1">Sequential CHF-RCPT-2027 series</p>
                </div>
                <div className="bg-gradient-to-br from-amber-900/50 to-slate-900 border border-amber-700/40 rounded-2xl p-4">
                  <p className="text-xs font-bold text-amber-300">Quotations / Invoices</p>
                  <p className="text-2xl font-extrabold mt-1">{orders.filter((o) => o.invoice_no).length}</p>
                  <p className="text-[11px] text-slate-400 mt-1">Sequential CHF-INV-2027 series</p>
                </div>
                <div className="bg-gradient-to-br from-purple-900/50 to-slate-900 border border-purple-700/40 rounded-2xl p-4">
                  <p className="text-xs font-bold text-purple-300">Awaiting Chef Quote</p>
                  <p className="text-2xl font-extrabold mt-1">{orders.filter((o) => o.status === 'awaiting_quote').length}</p>
                  <p className="text-[11px] text-slate-400 mt-1">Custom meals &amp; catering requests</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Invoicing &amp; Receipting Ledger</h2>
              <div className="divide-y divide-slate-200">
                {orders.map((order) => {
                  const printableRef = order.receipt_no || order.invoice_no || order.order_ref;
                  return (
                    <div key={order.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-sm text-slate-900">{order.invoice_no || `#${order.order_ref}`}</span>
                          {order.receipt_no && (
                            <span className="text-xs font-bold bg-emerald-100 text-emerald-900 px-2.5 py-0.5 rounded-full">
                              Receipt: {order.receipt_no}
                            </span>
                          )}
                          <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${isPaidOrder(order) ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                            {isPaidOrder(order) ? 'Paid' : 'Not Paid'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          <strong>{order.customer_name}</strong> ({order.customer_phone}) &bull; {order.items_summary}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="number"
                          min={1000}
                          step={500}
                          placeholder="Quote UGX"
                          value={quoteInputs[order.id] ?? ''}
                          onChange={(e) => setQuoteInputs((prev) => ({ ...prev, [order.id]: e.target.value }))}
                          className="w-32 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveQuote(order)}
                          className="bg-slate-900 hover:bg-amber-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                        >
                          Issue Quote
                        </button>
                        {!isPaidOrder(order) && Number(order.total_ugx) > 0 && (
                          <button
                            type="button"
                            onClick={() => handleOrderUpdate(order.id, { payment_status: 'Paid' })}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                          >
                            Confirm Paid &amp; Receipt
                          </button>
                        )}
                        <a
                          href={`/invoice/${encodeURIComponent(printableRef)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3 py-1.5 rounded-lg border border-slate-300"
                        >
                          PDF
                        </a>
                        {isPaidOrder(order) ? (
                          <a href={getReceiptWhatsappUrl(order)} target="_blank" rel="noopener noreferrer" className="bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-bold px-3 py-1.5 rounded-lg">
                            WhatsApp Receipt
                          </a>
                        ) : Number(order.total_ugx) > 0 ? (
                          <a href={getQuoteWhatsappUrl(order)} target="_blank" rel="noopener noreferrer" className="bg-blue-50 text-blue-800 border border-blue-300 text-xs font-bold px-3 py-1.5 rounded-lg">
                            WhatsApp Invoice
                          </a>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        {/* SCREEN 3: ORDERS BOARD (Editable Order Action & Payment Status; Read-Only Auto Order Status) */}
        {activeScreen === 'ORDERS_BOARD' && (
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { key: 'ALL', label: 'All Orders', count: orders.length, dot: 'bg-slate-600' },
                { key: 'waiting', label: 'Waiting', count: orders.filter((o) => ['waiting', 'pending', 'awaiting_quote', 'quoted'].includes(o.status)).length, dot: 'bg-purple-600' },
                { key: 'open', label: 'Open (Paid)', count: orders.filter((o) => ['open', 'preparing', 'paid'].includes(o.status)).length, dot: 'bg-blue-600' },
                { key: 'in_transit', label: 'In Transit', count: orders.filter((o) => o.status === 'in_transit').length, dot: 'bg-amber-500' },
                { key: 'delivered', label: 'Delivered', count: orders.filter((o) => o.status === 'delivered').length, dot: 'bg-emerald-500' },
              ].map((stat) => (
                <button
                  key={stat.key}
                  type="button"
                  onClick={() => setBoardStatusFilter(stat.key)}
                  className={`bg-white rounded-2xl p-4 border text-left transition ${
                    boardStatusFilter === stat.key ? 'border-slate-900 ring-1 ring-slate-900' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${stat.dot}`} />
                    {stat.count}
                  </p>
                </button>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Orders Board</h2>
                  <p className="text-xs text-slate-500">Select Accept to query client payment; marking Paid automatically changes status from Waiting to Open</p>
                </div>
                <input
                  type="text"
                  placeholder="Search order #, client name..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3.5 py-2 text-xs w-full sm:w-64"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase">
                      <th className="py-3.5 px-4">Order # (Receipt)</th>
                      <th className="py-3.5 px-4">Client Name</th>
                      <th className="py-3.5 px-4">Order Date</th>
                      <th className="py-3.5 px-4">Order Action</th>
                      <th className="py-3.5 px-4">Order Status</th>
                      <th className="py-3.5 px-4">Payment Status</th>
                      <th className="py-3.5 px-4 text-right">Total Value (UGX)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBoardOrders.map((order) => {
                      const displayOrderNo = order.receipt_no || order.invoice_no || `#${order.order_ref}`;
                      const paid = isPaidOrder(order);
                      const dateStr = new Date(order.created_at).toLocaleDateString('en-GB');
                      const isCancelled = order.status === 'cancelled' || order.status === 'cancelled_by_client';
                      const isAccepted =
                        paid || ['quoted', 'open', 'preparing', 'in_transit', 'delivered'].includes(order.status);

                      const statusLabel = isCancelled
                        ? 'Cancelled'
                        : order.status === 'flagged'
                        ? 'Flagged'
                        : order.status === 'delivered'
                        ? 'Delivered'
                        : order.status === 'in_transit'
                        ? 'In Transit'
                        : paid
                        ? 'Open'
                        : 'Waiting';

                      const statusStyle =
                        isCancelled || order.status === 'flagged'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : order.status === 'delivered'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : order.status === 'in_transit'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : paid
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-purple-50 text-purple-700 border-purple-200';

                      return (
                        <tr key={order.id} className="hover:bg-slate-50/80">
                          <td className="py-3.5 px-4 font-extrabold text-slate-900 whitespace-nowrap">{displayOrderNo}</td>
                          <td className="py-3.5 px-4 font-semibold text-slate-800">
                            {order.customer_name}
                            <span className="block text-[11px] font-normal text-slate-400">{order.customer_phone}</span>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">{dateStr}</td>

                          {/* Editable Order Action */}
                          <td className="py-3.5 px-4">
                            <select
                              value={isCancelled ? 'CANCEL' : isAccepted ? 'ACCEPT' : 'PENDING'}
                              onChange={async (e) => {
                                const action = e.target.value;
                                if (action === 'CANCEL') {
                                  await handleOrderUpdate(order.id, { status: 'cancelled' });
                                } else if (action === 'ACCEPT') {
                                  if (Number(order.total_ugx) <= 0) {
                                    setActiveScreen('FINANCE');
                                    return;
                                  }
                                  await handleOrderUpdate(order.id, { status: 'quoted' });
                                  window.open(getQuoteWhatsappUrl(order), '_blank', 'noopener,noreferrer');
                                }
                              }}
                              className="rounded-lg px-2.5 py-1 font-bold border border-slate-300 bg-white text-[11px]"
                            >
                              <option value="PENDING">Select Action...</option>
                              <option value="ACCEPT">✓ Accept (Query Payment)</option>
                              <option value="CANCEL">✕ Cancel Order</option>
                            </select>
                          </td>

                          {/* Read-Only Auto-Updated Order Status */}
                          <td className="py-3.5 px-4">
                            <span className={`inline-block rounded-full px-3 py-1 font-bold border text-[11px] ${statusStyle}`}>
                              ● {statusLabel}
                            </span>
                          </td>

                          {/* Editable Payment Status */}
                          <td className="py-3.5 px-4">
                            <select
                              value={paid ? 'Paid' : 'Not Paid'}
                              onChange={(e) => handleOrderUpdate(order.id, { payment_status: e.target.value })}
                              className={`rounded-full px-3 py-1 font-bold border text-[11px] ${
                                paid
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              <option value="Not Paid">● Not Paid</option>
                              <option value="Paid">● Paid</option>
                            </select>
                          </td>

                          <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap">
                            {Number(order.total_ugx) > 0 ? `${Number(order.total_ugx).toLocaleString()} UGX` : 'Waiting'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        {/* SCREEN 4: FOOD MANAGEMENT (Chef's Pantry + Menu Entries) */}
        {activeScreen === 'FOOD_MGMT' && (
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900">Food Management</h1>
                <p className="text-xs text-slate-500">Chef&apos;s Pantry stock &amp; ingredient costs + live customer menu entries</p>
              </div>

              <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setFoodSubTab('FOOD_STORE')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                    foodSubTab === 'FOOD_STORE' ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Food Store / Pantry ({pantryItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFoodSubTab('MENU_ENTRIES')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                    foodSubTab === 'MENU_ENTRIES' ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Menu Entries ({dishes.length})
                </button>
              </div>
            </div>

            {foodSubTab === 'FOOD_STORE' ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-slate-950 text-white rounded-2xl p-5 border-b-4 border-amber-500 shadow-2xs">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">Total Pantry Stock Value</p>
                    <p className="text-2xl font-extrabold mt-1">
                      {pantryItems.reduce((sum, i) => sum + Number(i.quantity) * Number(i.unit_cost_ugx), 0).toLocaleString()} UGX
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl p-5 border border-slate-200 border-b-4 border-b-emerald-500 shadow-2xs">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">In-Stock Ingredients</p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1">
                      {pantryItems.filter((i) => Number(i.quantity) > Number(i.reorder_level)).length} Items
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl p-5 border border-slate-200 border-b-4 border-b-red-500 shadow-2xs">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-red-600">Low Stock / Restock Alerts</p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1">
                      {pantryItems.filter((i) => Number(i.quantity) <= Number(i.reorder_level)).length} Alert{pantryItems.filter((i) => Number(i.quantity) <= Number(i.reorder_level)).length === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleAddPantryItem} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                  <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">+ Record Pantry Stock / Ingredient Purchase</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    <input
                      type="text"
                      placeholder="Ingredient (e.g. Chicken Breast, Rice) *"
                      value={pantryName}
                      onChange={(e) => setPantryName(e.target.value)}
                      className="lg:col-span-2 border border-slate-300 rounded-xl px-3 py-2 text-xs"
                      required
                    />
                    <select
                      value={pantryCategory}
                      onChange={(e) => setPantryCategory(e.target.value)}
                      className="border border-slate-300 rounded-xl px-3 py-2 text-xs bg-white font-semibold"
                    >
                      <option value="Vegetables">Vegetables</option>
                      <option value="Meat & Poultry">Meat &amp; Poultry</option>
                      <option value="Fish & Seafood">Fish &amp; Seafood</option>
                      <option value="Dairy & Eggs">Dairy &amp; Eggs</option>
                      <option value="Grains & Dry Store">Grains &amp; Dry Store</option>
                      <option value="Spices & Oils">Spices &amp; Oils</option>
                    </select>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={pantryQty}
                        onChange={(e) => setPantryQty(Number(e.target.value))}
                        className="w-20 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold"
                        required
                      />
                      <select
                        value={pantryUnit}
                        onChange={(e) => setPantryUnit(e.target.value)}
                        className="flex-1 border border-slate-300 rounded-xl px-2 py-2 text-xs bg-white"
                      >
                        <option value="kg">kg</option>
                        <option value="liters">liters</option>
                        <option value="trays">trays</option>
                        <option value="pcs">pcs</option>
                        <option value="bunches">bunches</option>
                      </select>
                    </div>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      placeholder="Unit Cost (UGX)"
                      value={pantryCost}
                      onChange={(e) => setPantryCost(Number(e.target.value))}
                      className="border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold"
                      required
                    />
                    <button type="submit" disabled={savingPantry} className="bg-slate-900 hover:bg-amber-600 text-white font-bold text-xs px-4 py-2 rounded-xl transition">
                      {savingPantry ? 'Adding...' : 'Add to Pantry'}
                    </button>
                  </div>
                </form>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {['ALL', 'Vegetables', 'Meat & Poultry', 'Fish & Seafood', 'Dairy & Eggs', 'Grains & Dry Store', 'Spices & Oils'].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setStoreIngredientFilter(cat)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                          storeIngredientFilter === cat ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-slate-600 border-slate-200 hover:border-amber-400'
                        }`}
                      >
                        {cat === 'ALL' ? 'All Pantry Supplies' : cat}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    placeholder="Search pantry item..."
                    value={foodSearch}
                    onChange={(e) => setFoodSearch(e.target.value)}
                    className="border border-slate-300 rounded-xl px-3.5 py-1.5 text-xs w-full md:w-56"
                  />
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase">
                          <th className="py-3.5 px-4">Ingredient / Supply</th>
                          <th className="py-3.5 px-4">Category</th>
                          <th className="py-3.5 px-4">Stock Level</th>
                          <th className="py-3.5 px-4">Unit Cost (UGX)</th>
                          <th className="py-3.5 px-4">Total Stock Value</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-4 text-right">Quick Adjust</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {pantryItems
                          .filter((item) => {
                            if (storeIngredientFilter !== 'ALL' && item.category !== storeIngredientFilter) return false;
                            if (foodSearch.trim() && !item.name.toLowerCase().includes(foodSearch.toLowerCase())) return false;
                            return true;
                          })
                          .map((item) => {
                            const qty = Number(item.quantity);
                            const isLow = qty <= Number(item.reorder_level);
                            const totalVal = qty * Number(item.unit_cost_ugx);

                            return (
                              <tr key={item.id} className="hover:bg-slate-50/80">
                                <td className="py-3.5 px-4 font-extrabold text-slate-900">{item.name}</td>
                                <td className="py-3.5 px-4 text-slate-600">{item.category}</td>
                                <td className="py-3.5 px-4 font-extrabold text-slate-900">{qty} {item.unit}</td>
                                <td className="py-3.5 px-4 text-slate-700">{Number(item.unit_cost_ugx).toLocaleString()} UGX / {item.unit}</td>
                                <td className="py-3.5 px-4 font-extrabold text-slate-900">{totalVal.toLocaleString()} UGX</td>
                                <td className="py-3.5 px-4">
                                  <span className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] ${isLow ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                    {isLow ? '● Low Stock' : '● In Stock'}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                                  <button type="button" onClick={() => handleAdjustPantryStock(item, -1)} className="px-2.5 py-1 rounded-lg border border-slate-300 font-bold hover:bg-slate-100">-1</button>
                                  <button type="button" onClick={() => handleAdjustPantryStock(item, 1)} className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold hover:bg-amber-600">+1</button>
                                  <button type="button" onClick={() => handleDeletePantryItem(item)} className="px-2 py-1 rounded-lg text-red-600 hover:bg-red-50 font-bold">&times;</button>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <form onSubmit={handleAddDish} className="bg-white p-6 rounded-2xl shadow-2xs border border-slate-200 space-y-4">
                  <h2 className="text-lg font-bold">Publish New Menu Entry</h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Dish Name *</label>
                      <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm" required />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Selling Price (UGX) *</label>
                      <input type="number" min={1000} step={500} value={priceUgx} onChange={(e) => setPriceUgx(Number(e.target.value))} className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm" required />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Section Category</label>
                      <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm bg-white">
                        <option value="Recipes">Recipes</option>
                        <option value="Cooking">Cooking</option>
                        <option value="Culture">Culture</option>
                        <option value="Videos">Videos</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Upload Dish Photo</label>
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} disabled={uploadingPhoto} className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-amber-100 file:text-amber-900" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Meal Type</label>
                      <select value={mealType} onChange={(e) => setMealType(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm bg-white">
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
                      <select value={cuisine} onChange={(e) => setCuisine(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm bg-white">
                        <option value="Mediterranean">Mediterranean</option>
                        <option value="Intercontinental">Intercontinental</option>
                        <option value="Asian">Asian</option>
                        <option value="African">African</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Main Ingredient</label>
                      <select value={mainIngredient} onChange={(e) => setMainIngredient(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm bg-white">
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
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Prep Time</label>
                      <input type="text" value={prepTime} onChange={(e) => setPrepTime(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Serving Size</label>
                      <input type="text" value={servings} onChange={(e) => setServings(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Cooking Reel URL (Optional)</label>
                    <input type="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm" />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Ingredients &amp; Recipe Steps *</label>
                    <textarea rows={3} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm" required />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
                      Publish immediately to live website
                    </label>
                    <button type="submit" disabled={saving || uploadingPhoto} className="bg-slate-900 hover:bg-amber-600 text-white font-bold px-6 py-2.5 rounded-xl text-sm">
                      {saving ? 'Saving...' : 'Save Menu Entry'}
                    </button>
                  </div>
                  {message && <p className="text-sm font-semibold text-emerald-700">{message}</p>}
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {dishes.map((dish) => (
                    <div key={dish.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs flex flex-col justify-between">
                      <div>
                        <div className="relative h-36 bg-slate-100">
                          {dish.cover_image_url ? (
                            <img src={dish.cover_image_url} alt={dish.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-xs font-bold text-slate-400">No Photo</div>
                          )}
                          <span className={`absolute top-2 right-2 text-[10px] font-extrabold px-2 py-0.5 rounded-full ${dish.published ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-amber-300'}`}>
                            {dish.published ? 'Live' : 'Sold Out'}
                          </span>
                        </div>
                        <div className="p-3.5">
                          <p className="font-bold text-sm text-slate-900 line-clamp-1">{dish.title}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{dish.category} &bull; {dish.main_ingredient || 'Chicken'} &bull; {dish.meal_type || 'Lunch'}</p>
                        </div>
                      </div>

                      <div className="p-3.5 pt-0 space-y-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={1000}
                            step={500}
                            value={priceEdits[dish.id] ?? dish.price_ugx}
                            onChange={(e) => setPriceEdits((prev) => ({ ...prev, [dish.id]: e.target.value }))}
                            className="w-full border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold"
                          />
                          <button type="button" onClick={() => handleUpdateDishPrice(dish.id)} className="bg-slate-900 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg">
                            Save
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleDishPublished(dish)}
                            className="flex-1 text-[11px] font-bold py-1 rounded-lg border border-slate-300 hover:bg-slate-50"
                          >
                            {dish.published ? 'Sold Out' : 'Restock'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDish(dish)}
                            className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-red-50 text-red-700 border border-red-200"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SCREEN 5: WEBSITE TAB */}
        {activeScreen === 'WEBSITE' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <h1 className="text-xl font-extrabold text-slate-900">Website Storefront Channel</h1>
                  <span className={`text-xs font-bold px-3 py-0.5 rounded-full ${websiteStatus === 'online' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                    {websiteStatus === 'online' ? '● Online (Accepting Orders)' : '● Paused (Kitchen Break)'}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Toggle your public website between Online and Paused when the kitchen is closed or at full event capacity.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleToggleWebsiteStatus}
                  className={`px-5 py-2.5 rounded-xl text-xs font-extrabold transition ${
                    websiteStatus === 'online'
                      ? 'bg-amber-100 text-amber-900 hover:bg-amber-200 border border-amber-300'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {websiteStatus === 'online' ? 'Pause Website Orders' : 'Resume Website Online'}
                </button>

                  <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm('Wipe all test orders, reviews, and pantry items and reset CHF-INV-2027-001?')) return;
                    const res = await fetch('/api/settings', { method: 'DELETE' });
                    if (res.ok) await loadDashboardData();
                  }}
                  className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold px-4 py-2.5 rounded-xl"
                >
                  Reset Test Data
                </button>

                <a href="/" target="_blank" rel="noopener noreferrer" className="bg-slate-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl">
                  Open Site &rarr;
                </a>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="bg-slate-100 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Live Storefront Preview</span>
                <span>client-blog-platform.bjonan3630.workers.dev</span>
              </div>
              <iframe src="/" title="Live Chef Website Preview" className="w-full h-[650px] border-0" />
            </div>
          </div>
        )}

        {/* SCREEN 6: CLIENT REVIEWS MODERATION */}
        {activeScreen === 'REVIEWS' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-extrabold text-slate-900">Client Reviews &amp; Testimonials ({reviews.length})</h1>
                <p className="text-xs text-slate-500">
                  Read timestamped feedback submitted by diners on the live site and remove any spam comments
                </p>
              </div>
              <button
                type="button"
                onClick={loadDashboardData}
                className="text-xs font-bold bg-slate-100 hover:bg-slate-200 px-3.5 py-2 rounded-xl self-start sm:self-auto"
              >
                Refresh Reviews
              </button>
            </div>

            {reviews.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                No guest reviews submitted yet. Reviews posted on the public Reviews tab appear here automatically.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {reviews.map((rev) => (
                  <div key={rev.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-amber-500 text-base tracking-tight">
                          {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(rev.created_at).toLocaleString('en-UG', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 italic">&ldquo;{rev.comment}&rdquo;</p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">&mdash; {rev.customer_name}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteReview(rev)}
                        className="text-[11px] font-bold px-3 py-1 rounded-lg bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition"
                      >
                        Delete Review
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
