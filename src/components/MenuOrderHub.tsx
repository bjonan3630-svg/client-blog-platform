'use client';

import { useState, useEffect } from 'react';

export interface Dish {
  id: number;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  category: string;
  meal_type?: string | null;
  cuisine?: string | null;
  main_ingredient?: string | null;
  prep_time?: string | null;
  servings?: string | null;
  cover_image_url: string | null;
  video_url?: string | null;
  price_ugx: number;
}

export interface ReviewItem {
  id: number;
  receipt_no: string;
  customer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

interface MenuOrderHubProps {
  dishes: Dish[];
  initialReviews?: ReviewItem[];
  paypalHandle: string;
  chefWhatsapp: string;
}

type OrderTrayType = 'MENU' | 'CUSTOM_MEAL' | 'CATERING';
type RecipeFilterGroup = 'ALL' | 'MEAL' | 'CUISINE' | 'INGREDIENT';

interface TrackedOrder {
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
}

const MEAL_OPTIONS = ['Breakfast', 'Lunch', 'Dinner', 'Appetizers', 'Desserts', 'Snacks'];
const CUISINE_OPTIONS = ['Mediterranean', 'Intercontinental', 'Asian', 'African'];
const INGREDIENT_OPTIONS = ['Chicken', 'Beef', 'Fish', 'Pork', 'Lamb', 'Eggs', 'Cheese', 'Vegetables'];

export default function MenuOrderHub({
  dishes,
  initialReviews = [],
  paypalHandle,
  chefWhatsapp,
}: MenuOrderHubProps) {
  const [activeTab, setActiveTab] = useState('Recipes');
  const [recipeFilterGroup, setRecipeFilterGroup] = useState<RecipeFilterGroup>('ALL');
  const [selectedSubFilter, setSelectedSubFilter] = useState<string>('');
  const [recipeSearchText, setRecipeSearchText] = useState('');
  const [selectedDishModal, setSelectedDishModal] = useState<Dish | null>(null);

  const [activeTray, setActiveTray] = useState<OrderTrayType>('MENU');
  const [cart, setCart] = useState<Record<number, number>>({});

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'MOMO_CARD' | 'PAYPAL' | 'CASH_ON_DELIVERY'>('MOMO_CARD');

  const [menuNotes, setMenuNotes] = useState('');
  const [customDishTitle, setCustomDishTitle] = useState('');
  const [customPortions, setCustomPortions] = useState(2);
  const [customDetails, setCustomDetails] = useState('');

  const [eventType, setEventType] = useState('Private Dinner / Party');
  const [eventDate, setEventDate] = useState('');
  const [guestCount, setGuestCount] = useState(25);
  const [cateringMenuNotes, setCateringMenuNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState<{
    orderRef: string;
    invoiceNo?: string | null;
    trayLabel: string;
    summary: string;
    totalUgx: number;
    method: string;
    isQuote: boolean;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const [trackedOrder, setTrackedOrder] = useState<TrackedOrder | null>(null);
  const [trackerMsg, setTrackerMsg] = useState('');
  const [payingQuote, setPayingQuote] = useState(false);
  const [cancellingQuote, setCancellingQuote] = useState(false);

  // Verified Diner Reviews
  const [reviews, setReviews] = useState<ReviewItem[]>(initialReviews);
  const [revReceipt, setRevReceipt] = useState('');
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revFeedback, setRevFeedback] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const waBase = 'https://wa.' + 'me/';
  const ppBase = 'https://www.paypal.' + 'com/paypalme/';

  async function fetchOrderStatus(refCode: string) {
    if (!refCode.trim()) return;
    setTrackerMsg('');
    const res = await fetch(`/api/orders?order_ref=${encodeURIComponent(refCode.trim())}`);
    const data = await res.json();
    if (res.ok && data.order) {
      setTrackedOrder(data.order);
    } else {
      setTrackedOrder(null);
      setTrackerMsg(data.error || 'Order not found.');
    }
  }

  useEffect(() => {
    if (typeof window !== 'undefined') {
      // Load saved customer details for 2-tap repeat ordering
      try {
        const saved = localStorage.getItem('chef_hub_customer');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.name) setCustomerName(parsed.name);
          if (parsed.phone) setCustomerPhone(parsed.phone);
          if (parsed.email) setCustomerEmail(parsed.email);
          if (parsed.location) setDeliveryLocation(parsed.location);
        }
      } catch {}

      const params = new URLSearchParams(window.location.search);
      const orderParam = params.get('order');
      if (orderParam) {
        setActiveTab('Direct Kitchen Order');
        fetchOrderStatus(orderParam);
      }
    }
  }, []);

  async function handlePayQuotedOrder() {
    if (!trackedOrder) return;
    setPayingQuote(true);
    setTrackerMsg('');

    const res = await fetch('/api/orders', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_ref: trackedOrder.invoice_no || trackedOrder.order_ref }),
    });
    const data = await res.json();
    setPayingQuote(false);

    if (data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
    } else if (data.demoMode) {
      setTrackerMsg(data.message);
    } else {
      setTrackerMsg(data.error || 'Could not start Mobile Money payment.');
    }
  }

  async function handleCancelOrder() {
    if (!trackedOrder) return;
    setCancellingQuote(true);
    setTrackerMsg('');

    const res = await fetch('/api/orders', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_ref: trackedOrder.invoice_no || trackedOrder.order_ref }),
    });
    const data = await res.json();
    setCancellingQuote(false);

    if (res.ok) {
      await fetchOrderStatus(trackedOrder.invoice_no || trackedOrder.order_ref);
      setTrackerMsg('Your order has been cancelled. You can also notify the chef on WhatsApp below.');
    } else {
      setTrackerMsg(data.error || 'Could not cancel order.');
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingReview(true);
    setRevFeedback('');

    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        receipt_no: revReceipt,
        customer_name: revName,
        rating: revRating,
        comment: revComment,
      }),
    });
    const data = await res.json();
    setSubmittingReview(false);

    if (res.ok) {
      setRevFeedback('Thank you! Your verified diner review is now live.');
      setRevReceipt('');
      setRevComment('');
      const listRes = await fetch('/api/reviews');
      if (listRes.ok) {
        const listData = await listRes.json();
        setReviews(listData.reviews || []);
      }
    } else {
      setRevFeedback(data.error || 'Could not verify receipt.');
    }
  }

  const navTabs = ['Recipes', 'Cooking', 'Culture', 'Videos', 'Direct Kitchen Order', 'About Chef'];

  const filteredDishes = dishes.filter((d) => {
    if (activeTab === 'Videos') {
      return Boolean(d.video_url && d.video_url.trim().length > 0);
    }

    const matchesCategory = (d.category || '').toLowerCase() === activeTab.toLowerCase();
    if (!matchesCategory) return false;

    if (activeTab === 'Recipes') {
      const q = recipeSearchText.trim().toLowerCase();
      if (q) {
        const haystack = `${d.title} ${d.excerpt || ''} ${d.meal_type || ''} ${d.cuisine || ''} ${d.main_ingredient || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (recipeFilterGroup === 'MEAL' && selectedSubFilter) {
        const target = selectedSubFilter.toLowerCase();
        return (d.meal_type || '').toLowerCase() === target || `${d.title} ${d.excerpt || ''}`.toLowerCase().includes(target);
      }

      if (recipeFilterGroup === 'CUISINE' && selectedSubFilter) {
        const target = selectedSubFilter.toLowerCase();
        return (d.cuisine || '').toLowerCase() === target || `${d.title} ${d.excerpt || ''}`.toLowerCase().includes(target);
      }

      if (recipeFilterGroup === 'INGREDIENT' && selectedSubFilter) {
        const target = selectedSubFilter.toLowerCase();
        return (d.main_ingredient || '').toLowerCase() === target || `${d.title} ${d.excerpt || ''}`.toLowerCase().includes(target);
      }
    }

    return true;
  });

  function addToCart(id: number) {
    setCart((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
    setActiveTray('MENU');
    setOrderResult(null);
  }

  function updateQty(id: number, delta: number) {
    setCart((prev) => {
      const next = (prev[id] || 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  }

  const cartItems = Object.entries(cart)
    .map(([idStr, qty]) => {
      const dish = dishes.find((d) => d.id === Number(idStr));
      return dish ? { dish, qty } : null;
    })
    .filter(Boolean) as { dish: Dish; qty: number }[];

  const totalCount = cartItems.reduce((sum, item) => sum + item.qty, 0);
  const menuTotalUgx = cartItems.reduce((sum, item) => sum + Number(item.dish.price_ugx || 15000) * item.qty, 0);

  const menuSummary = cartItems
    .map((item) => `${item.qty}x ${item.dish.title} (${(Number(item.dish.price_ugx || 15000) * item.qty).toLocaleString()} UGX)`)
    .join(', ');

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    let trayLabel = 'Menu Order';
    let itemsSummary = '';
    let totalUgx = 0;
    let notes = '';

    if (activeTray === 'MENU') {
      if (cartItems.length === 0) {
        setErrorMsg('Your Menu Order Tray is empty. Add at least one dish from the menu—or switch to Custom Meal Tray or Catering Order Tray.');
        return;
      }
      trayLabel = 'Menu Order Tray';
      itemsSummary = menuSummary;
      totalUgx = menuTotalUgx;
      notes = menuNotes;
    } else if (activeTray === 'CUSTOM_MEAL') {
      if (!customDishTitle.trim() || !customDetails.trim()) {
        setErrorMsg('Please enter the custom dish name and cooking instructions.');
        return;
      }
      trayLabel = 'Custom Meal Tray';
      itemsSummary = `[Custom Meal] ${customPortions}x ${customDishTitle.trim()} — ${customDetails.trim()}`;
      totalUgx = 0;
      notes = customDetails.trim();
    } else {
      if (!eventDate || !cateringMenuNotes.trim()) {
        setErrorMsg('Please select your event date and describe your catering menu preferences.');
        return;
      }
      trayLabel = 'Catering Order Tray';
      itemsSummary = `[Catering: ${eventType}] ${guestCount} Guests on ${eventDate} — ${cateringMenuNotes.trim()}`;
      totalUgx = 0;
      notes = cateringMenuNotes.trim();
    }

    // Save customer contact info locally for fast repeat ordering
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          'chef_hub_customer',
          JSON.stringify({
            name: customerName,
            phone: customerPhone,
            email: customerEmail,
            location: deliveryLocation,
          })
        );
      } catch {}
    }

    setSubmitting(true);
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        delivery_location: deliveryLocation,
        items_summary: itemsSummary,
        total_ugx: totalUgx,
        payment_method: paymentMethod,
        notes,
      }),
    });

    const data = await res.json();
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(data.error || 'Could not submit order.');
      return;
    }

    if (data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
      return;
    }

    setOrderResult({
      orderRef: data.orderRef,
      invoiceNo: data.invoiceNo,
      trayLabel,
      summary: itemsSummary,
      totalUgx,
      method: paymentMethod,
      isQuote: totalUgx === 0,
    });

    if (activeTray === 'MENU') setCart({});
  }

  const whatsappText = orderResult
    ? encodeURIComponent(
        `Hello Chef! New *${orderResult.trayLabel}* (${orderResult.invoiceNo || `#${orderResult.orderRef}`}):\n• Details: ${orderResult.summary}\n• Total: ${
          orderResult.totalUgx > 0 ? `${orderResult.totalUgx.toLocaleString()} UGX` : 'Awaiting Chef Quotation'
        }\n• Preferred Payment: ${orderResult.method}\n• Name: ${customerName} (${customerPhone})\n• Location: ${deliveryLocation}`
      )
    : '';

  const cancelWhatsappText = trackedOrder
    ? encodeURIComponent(
        `Hello Chef, I would like to decline the quotation and cancel ${trackedOrder.invoice_no || `#${trackedOrder.order_ref}`} (${trackedOrder.items_summary}) as it is outside my current budget. Thank you!`
      )
    : '';

  const canClientCancel =
    trackedOrder &&
    (trackedOrder.status === 'awaiting_quote' ||
      trackedOrder.status === 'quoted' ||
      trackedOrder.status === 'pending');

  const activeSubOptions =
    recipeFilterGroup === 'MEAL'
      ? MEAL_OPTIONS
      : recipeFilterGroup === 'CUISINE'
      ? CUISINE_OPTIONS
      : recipeFilterGroup === 'INGREDIENT'
      ? INGREDIENT_OPTIONS
      : [];
  return (
    <div className="space-y-8 pb-24">
      <nav className="bg-black text-white rounded-xl px-4 py-3.5 shadow-sm overflow-x-auto">
        <div className="flex items-center justify-center gap-6 sm:gap-10 min-w-max">
          {navTabs.map((tab) => {
            const isOrderTab = tab === 'Direct Kitchen Order';
            const isSelected = activeTab === tab;

            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`text-xs sm:text-sm font-extrabold uppercase tracking-[0.18em] transition flex items-center gap-2 ${
                  isSelected
                    ? 'text-amber-400 underline underline-offset-8'
                    : isOrderTab
                    ? 'text-amber-300 hover:text-amber-400'
                    : 'text-white hover:text-amber-300'
                }`}
              >
                <span>{tab.toUpperCase()}</span>
                {isOrderTab && totalCount > 0 && (
                  <span className="bg-amber-600 text-white text-[11px] font-bold px-2 py-0.5 rounded-full no-underline">
                    {totalCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {activeTab === 'Direct Kitchen Order' ? (
        <section id="order-tray" className="space-y-6">
          {/* Only displays when a client opens a direct quotation payment link (?order=CHF-INV-...) */}
          {trackedOrder && (
            <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-sm text-white">
                    {trackedOrder.invoice_no || `#${trackedOrder.order_ref}`}
                  </span>
                  {trackedOrder.receipt_no && (
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      Receipt: {trackedOrder.receipt_no}
                    </span>
                  )}
                  <span
                    className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                      trackedOrder.status === 'cancelled_by_client'
                        ? 'bg-red-500/20 text-red-300 border-red-500/40'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    }`}
                  >
                    {trackedOrder.status === 'awaiting_quote'
                      ? 'Wait for Quotation'
                      : trackedOrder.status === 'quoted'
                      ? 'Quotation Ready — Pay Now'
                      : trackedOrder.status === 'cancelled_by_client'
                      ? 'Cancelled by Client'
                      : trackedOrder.status.replace('_', ' ')}
                  </span>
                </div>
                <span className="text-base font-extrabold text-amber-400">
                  {trackedOrder.status === 'cancelled_by_client'
                    ? 'Cancelled'
                    : Number(trackedOrder.total_ugx) > 0
                    ? `${Number(trackedOrder.total_ugx).toLocaleString()} UGX`
                    : 'Wait for Quotation'}
                </span>
              </div>

              <p className="text-xs text-slate-300">{trackedOrder.items_summary}</p>

              {trackedOrder.status === 'awaiting_quote' && (
                <p className="text-xs text-amber-200 bg-amber-950/60 border border-amber-700/50 rounded-lg p-3">
                  <strong>Wait for Quotation:</strong> The chef is reviewing your request and will send your quotation on WhatsApp shortly.
                </p>
              )}

              {trackedOrder.status === 'cancelled_by_client' && (
                <div className="bg-red-950/60 border border-red-800/60 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-xs text-red-200">
                    You cancelled this order. Need a revised menu? Let the chef know on WhatsApp.
                  </span>
                  <a
                    href={`${waBase}${chefWhatsapp}?text=${cancelWhatsappText}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg shrink-0"
                  >
                    Notify Chef on WhatsApp
                  </a>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {Number(trackedOrder.total_ugx) > 0 &&
                  trackedOrder.status !== 'paid' &&
                  trackedOrder.status !== 'preparing' &&
                  trackedOrder.status !== 'delivered' &&
                  trackedOrder.status !== 'cancelled_by_client' && (
                    <>
                      <button
                        type="button"
                        onClick={handlePayQuotedOrder}
                        disabled={payingQuote}
                        className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-4 py-2.5 rounded-lg"
                      >
                        {payingQuote
                          ? 'Opening Payment...'
                          : `Pay ${Number(trackedOrder.total_ugx).toLocaleString()} UGX (MTN MoMo / Airtel / Card)`}
                      </button>
                      <a
                        href={`${ppBase}${paypalHandle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-[#0070ba] hover:bg-[#005ea6] text-white text-xs font-bold px-4 py-2.5 rounded-lg"
                      >
                        Pay via PayPal
                      </a>
                    </>
                  )}

                {canClientCancel && (
                  <button
                    type="button"
                    onClick={handleCancelOrder}
                    disabled={cancellingQuote}
                    className="bg-red-600/20 hover:bg-red-600/40 border border-red-500/50 text-red-200 text-xs font-bold px-4 py-2.5 rounded-lg"
                  >
                    {cancellingQuote ? 'Cancelling...' : 'Decline Quote / Cancel Order'}
                  </button>
                )}
              </div>

              {(trackedOrder.status === 'paid' ||
                trackedOrder.status === 'preparing' ||
                trackedOrder.status === 'delivered') && (
                <p className="text-xs font-bold text-emerald-400">
                  &#10003; Payment Confirmed! Official Receipt: {trackedOrder.receipt_no || 'Issued'}.
                </p>
              )}

              {trackerMsg && <p className="text-xs text-amber-300">{trackerMsg}</p>}
            </div>
          )}

          {/* Three Order Tray Selector Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => {
                setActiveTray('MENU');
                setOrderResult(null);
                setErrorMsg('');
              }}
              className={`p-5 rounded-2xl border-2 text-left transition ${
                activeTray === 'MENU'
                  ? 'border-amber-600 bg-white shadow-md'
                  : 'border-slate-200 bg-white/80 hover:border-amber-400'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700">Tray 1</span>
                {totalCount > 0 && (
                  <span className="text-xs font-bold bg-amber-600 text-white px-2.5 py-0.5 rounded-full">
                    {totalCount} item{totalCount > 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 mt-1">Menu Order Tray</h3>
              <p className="text-xs text-slate-600 mt-1">
                Order ready dishes selected from today&apos;s Recipes &amp; Cooking menu.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTray('CUSTOM_MEAL');
                setOrderResult(null);
                setErrorMsg('');
              }}
              className={`p-5 rounded-2xl border-2 text-left transition ${
                activeTray === 'CUSTOM_MEAL'
                  ? 'border-amber-600 bg-white shadow-md'
                  : 'border-slate-200 bg-white/80 hover:border-amber-400'
              }`}
            >
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700">Tray 2</span>
              <h3 className="text-lg font-extrabold text-slate-900 mt-1">Custom Meal Tray</h3>
              <p className="text-xs text-slate-600 mt-1">
                Request a personalized dish or family meal—chef sends a custom quotation before you pay.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTray('CATERING');
                setOrderResult(null);
                setErrorMsg('');
              }}
              className={`p-5 rounded-2xl border-2 text-left transition ${
                activeTray === 'CATERING'
                  ? 'border-amber-600 bg-white shadow-md'
                  : 'border-slate-200 bg-white/80 hover:border-amber-400'
              }`}
            >
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700">Tray 3</span>
              <h3 className="text-lg font-extrabold text-slate-900 mt-1">Catering Order Tray</h3>
              <p className="text-xs text-slate-600 mt-1">
                Book the chef for private dinners, birthdays, weddings, or corporate events.
              </p>
            </button>
          </div>

          {/* Active Tray Checkout Box */}
          <div className="bg-white border-2 border-amber-500 rounded-2xl p-6 shadow-md space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  {activeTray === 'MENU'
                    ? 'Tray 1 • Ready Menu Checkout'
                    : activeTray === 'CUSTOM_MEAL'
                    ? 'Tray 2 • Personalized Dish Request'
                    : 'Tray 3 • Event & Group Catering'}
                </span>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {activeTray === 'MENU'
                    ? 'Menu Order Tray'
                    : activeTray === 'CUSTOM_MEAL'
                    ? 'Custom Meal Tray'
                    : 'Catering Order Tray'}
                </h2>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Order Status / Total</p>
                <p className="text-xl font-extrabold text-amber-700">
                  {activeTray === 'MENU' ? `${menuTotalUgx.toLocaleString()} UGX` : 'Wait for Quotation'}
                </p>
              </div>
            </div>

            {activeTray === 'MENU' && (
              <>
                {cartItems.length > 0 ? (
                  <div className="bg-slate-50 rounded-xl p-4 space-y-2">
                    {cartItems.map(({ dish, qty }) => (
                      <div key={dish.id} className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-800">
                          {qty} &times; {dish.title}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-slate-900">
                            {(qty * (Number(dish.price_ugx) || 15000)).toLocaleString()} UGX
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(dish.id, -qty)}
                            className="text-xs text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-slate-600 bg-slate-50 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span>
                      Your Menu Order Tray is empty. Browse <strong>Recipes</strong> or <strong>Cooking</strong> to add dishes—or pick <strong>Custom Meal Tray</strong> above.
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('Recipes')}
                      className="text-xs font-bold text-amber-700 hover:underline self-start sm:self-auto shrink-0"
                    >
                      Browse Menu &rarr;
                    </button>
                  </div>
                )}

                <input
                  type="text"
                  placeholder="Spice level, allergy note, or delivery instructions (Optional)"
                  value={menuNotes}
                  onChange={(e) => setMenuNotes(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </>
            )}

            {activeTray === 'CUSTOM_MEAL' && (
              <div className="space-y-4 bg-amber-50/50 border border-amber-200 rounded-xl p-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                      Desired Dish or Meal Name *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Whole Roasted Goat Leg with Pilau & Greens"
                      value={customDishTitle}
                      onChange={(e) => setCustomDishTitle(e.target.value)}
                      className="w-full border border-slate-300 bg-white rounded-xl px-3.5 py-2.5 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                      Number of Plates / Portions *
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={customPortions}
                      onChange={(e) => setCustomPortions(Number(e.target.value))}
                      className="w-full border border-slate-300 bg-white rounded-xl px-3.5 py-2.5 text-sm"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Ingredients, Sides, Spice Level &amp; Preferred Delivery Time *
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Tell the chef exactly how you want your meal prepared and when you need it..."
                    value={customDetails}
                    onChange={(e) => setCustomDetails(e.target.value)}
                    className="w-full border border-slate-300 bg-white rounded-xl px-3.5 py-2.5 text-sm"
                    required
                  />
                </div>
              </div>
            )}

            {activeTray === 'CATERING' && (
              <div className="space-y-4 bg-amber-50/50 border border-amber-200 rounded-xl p-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Event Type *</label>
                    <select
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value)}
                      className="w-full border border-slate-300 bg-white rounded-xl px-3.5 py-2.5 text-sm"
                    >
                      <option value="Private Dinner / Party">Private Dinner / Party</option>
                      <option value="Corporate / Office Lunch">Corporate / Office Lunch</option>
                      <option value="Birthday / Anniversary">Birthday / Anniversary</option>
                      <option value="Introduction / Wedding">Introduction / Wedding</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Event Date *</label>
                    <input
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="w-full border border-slate-300 bg-white rounded-xl px-3.5 py-2.5 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Estimated Guests *</label>
                    <input
                      type="number"
                      min={5}
                      value={guestCount}
                      onChange={(e) => setGuestCount(Number(e.target.value))}
                      className="w-full border border-slate-300 bg-white rounded-xl px-3.5 py-2.5 text-sm"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Catering Menu Courses, Drinks &amp; Setup Needs *
                  </label>
                  <textarea
                    rows={3}
                    placeholder="List desired starters, mains, platters, drinks, or chafing dish setup..."
                    value={cateringMenuNotes}
                    onChange={(e) => setCateringMenuNotes(e.target.value)}
                    className="w-full border border-slate-300 bg-white rounded-xl px-3.5 py-2.5 text-sm"
                    required
                  />
                </div>
              </div>
            )}

            <form onSubmit={handlePlaceOrder} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="Your Full Name *"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
                  required
                />
                <input
                  type="tel"
                  placeholder="Phone / WhatsApp Number (e.g. 0772...) *"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="Delivery Area / Event Venue / Landmark *"
                  value={deliveryLocation}
                  onChange={(e) => setDeliveryLocation(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
                  required
                />
                <input
                  type="email"
                  placeholder="Email Address (Optional, for receipt/quote)"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Preferred Payment Method
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('MOMO_CARD')}
                    className={`p-3 rounded-xl border text-left text-xs font-semibold transition ${
                      paymentMethod === 'MOMO_CARD'
                        ? 'border-amber-600 bg-amber-50 text-amber-950'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    MTN MoMo / Airtel / Card
                    <span className="block font-normal text-slate-500 mt-0.5">Instant mobile prompt</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('PAYPAL')}
                    className={`p-3 rounded-xl border text-left text-xs font-semibold transition ${
                      paymentMethod === 'PAYPAL'
                        ? 'border-[#0070ba] bg-blue-50 text-blue-950'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    PayPal
                    <span className="block font-normal text-slate-500 mt-0.5">International &amp; diaspora orders</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CASH_ON_DELIVERY')}
                    className={`p-3 rounded-xl border text-left text-xs font-semibold transition ${
                      paymentMethod === 'CASH_ON_DELIVERY'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    Pay on Delivery
                    <span className="block font-normal text-slate-500 mt-0.5">Cash or MoMo upon arrival</span>
                  </button>
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 p-3 rounded-xl">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-amber-600 hover:bg-amber-700 disabled:bg-slate-400 text-white font-bold py-3.5 px-6 rounded-xl text-sm transition shadow-sm"
              >
                {submitting
                  ? 'Sending to Kitchen...'
                  : activeTray === 'MENU'
                  ? `Submit Menu Order (${menuTotalUgx.toLocaleString()} UGX)`
                  : activeTray === 'CUSTOM_MEAL'
                  ? 'Submit Custom Meal Request (Wait for Quotation)'
                  : 'Request Event Catering Quote (Wait for Quotation)'}
              </button>
            </form>

            {orderResult && (
              <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-5 space-y-3">
                <p className="text-sm font-bold text-emerald-900">
                  {orderResult.trayLabel} ({orderResult.invoiceNo || `#${orderResult.orderRef}`}) —{' '}
                  {orderResult.isQuote ? 'Wait for Quotation' : 'Order Received!'}
                </p>
                <p className="text-xs text-emerald-800">
                  {orderResult.summary}
                  {orderResult.totalUgx > 0 && (
                    <>
                      {' '}&bull; Total: <strong>{orderResult.totalUgx.toLocaleString()} UGX</strong>
                    </>
                  )}
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <a
                    href={`${waBase}${chefWhatsapp}?text=${whatsappText}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2.5 rounded-lg"
                  >
                    Notify Chef on WhatsApp
                  </a>
                  {orderResult.method === 'PAYPAL' && !orderResult.isQuote && (
                    <a
                      href={`${ppBase}${paypalHandle}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-[#0070ba] hover:bg-[#005ea6] text-white text-xs font-bold px-4 py-2.5 rounded-lg"
                    >
                      Pay via PayPal
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      ) : activeTab === 'About Chef' ? (
        <section className="bg-slate-950 text-white rounded-3xl p-6 sm:p-10 border border-slate-800 flex flex-col md:flex-row items-center gap-6 shadow-md">
          <img
            src="/chef-logo-512.png"
            alt="Executive Chef Emblem"
            className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white p-2 object-contain border-2 border-amber-500 shrink-0"
          />
          <div className="space-y-2.5 text-center md:text-left">
            <span className="text-xs font-extrabold uppercase tracking-widest text-amber-400">
              Meet the Executive Chef
            </span>
            <h2 className="text-2xl sm:text-3xl font-serif font-extrabold">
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
      ) : (
        <>
          {activeTab === 'Recipes' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (recipeFilterGroup === 'MEAL') {
                        setRecipeFilterGroup('ALL');
                        setSelectedSubFilter('');
                      } else {
                        setRecipeFilterGroup('MEAL');
                        setSelectedSubFilter(MEAL_OPTIONS[0]);
                      }
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition ${
                      recipeFilterGroup === 'MEAL'
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-amber-100'
                    }`}
                  >
                    By Meal
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (recipeFilterGroup === 'CUISINE') {
                        setRecipeFilterGroup('ALL');
                        setSelectedSubFilter('');
                      } else {
                        setRecipeFilterGroup('CUISINE');
                        setSelectedSubFilter(CUISINE_OPTIONS[0]);
                      }
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition ${
                      recipeFilterGroup === 'CUISINE'
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-amber-100'
                    }`}
                  >
                    By Cuisine
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (recipeFilterGroup === 'INGREDIENT') {
                        setRecipeFilterGroup('ALL');
                        setSelectedSubFilter('');
                      } else {
                        setRecipeFilterGroup('INGREDIENT');
                        setSelectedSubFilter(INGREDIENT_OPTIONS[0]);
                      }
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition ${
                      recipeFilterGroup === 'INGREDIENT'
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-amber-100'
                    }`}
                  >
                    By Ingredients
                  </button>
                </div>

                <input
                  type="text"
                  placeholder="Search recipes or ingredients..."
                  value={recipeSearchText}
                  onChange={(e) => setRecipeSearchText(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 w-full md:w-60"
                />
              </div>

              {activeSubOptions.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  {activeSubOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedSubFilter(opt)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                        selectedSubFilter === opt
                          ? 'bg-slate-900 text-amber-400 shadow-sm'
                          : 'bg-amber-50 text-amber-950 border border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {filteredDishes.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-700">
                No recipes matched{' '}
                <strong>
                  {selectedSubFilter ? `${selectedSubFilter} (${activeTab})` : activeTab}
                </strong>
                .
              </p>
              <p className="text-xs text-slate-500">
                Log into <strong>Chef Kitchen Login</strong> to add dishes tagged with Meal, Cuisine, and Main Ingredient.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredDishes.map((dish) => {
                const price = Number(dish.price_ugx) || 15000;
                const qtyInCart = cart[dish.id] || 0;

                return (
                  <article
                    key={dish.id}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDishModal(dish)}
                      className="text-left group block w-full focus:outline-none"
                    >
                      {dish.cover_image_url ? (
                        <img
                          src={dish.cover_image_url}
                          alt={dish.title}
                          className="w-full h-52 object-cover group-hover:opacity-95 transition"
                        />
                      ) : (
                        <div className="w-full h-36 bg-gradient-to-r from-slate-900 to-amber-900 flex items-center justify-center text-amber-200 text-xs font-bold uppercase tracking-widest">
                          {dish.category}
                        </div>
                      )}
                    </button>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
                              {dish.category}
                            </span>
                            {dish.meal_type && (
                              <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                                {dish.meal_type}
                              </span>
                            )}
                            {dish.cuisine && (
                              <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                                {dish.cuisine}
                              </span>
                            )}
                            {dish.main_ingredient && (
                              <span className="text-[11px] font-semibold bg-amber-50 text-amber-900 px-2 py-0.5 rounded">
                                {dish.main_ingredient}
                              </span>
                            )}
                          </div>
                          <span className="text-sm font-extrabold text-slate-900 bg-amber-100 px-3 py-1 rounded-full">
                            {price.toLocaleString()} UGX
                          </span>
                        </div>

                        {/* Prep Time & Serving Size Pills */}
                        <div className="flex items-center gap-3 mt-2 text-[11px] font-semibold text-slate-500">
                          <span>&#9201; {dish.prep_time || '45 mins'}</span>
                          <span>&#127869; {dish.servings || 'Serves 2'}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedDishModal(dish)}
                          className="text-left block w-full mt-2 group"
                        >
                          <h3 className="text-lg font-bold text-slate-900 group-hover:text-amber-700 transition">
                            {dish.title}
                          </h3>
                          <p className="text-sm text-slate-600 mt-1.5 line-clamp-3">
                            {dish.excerpt || dish.content}
                          </p>
                          <span className="inline-block mt-2 text-xs font-bold text-amber-700 group-hover:underline">
                            Read Full Recipe &amp; Ingredients &rarr;
                          </span>
                        </button>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
                        {dish.video_url && (
                          <a
                            href={dish.video_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full text-center bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold py-2 px-4 rounded-xl text-xs transition"
                          >
                            &#9654; Watch Cooking Reel
                          </a>
                        )}

                        {qtyInCart === 0 ? (
                          <button
                            type="button"
                            onClick={() => addToCart(dish.id)}
                            className="w-full bg-slate-900 hover:bg-amber-600 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition"
                          >
                            + Add to Menu Tray
                          </button>
                        ) : (
                          <div className="flex items-center justify-between bg-amber-50 border border-amber-300 rounded-xl px-3 py-1.5">
                            <button
                              type="button"
                              onClick={() => updateQty(dish.id, -1)}
                              className="w-8 h-8 rounded-lg bg-white border border-slate-300 font-bold text-slate-800"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTray('MENU');
                                setActiveTab('Direct Kitchen Order');
                              }}
                              className="text-xs font-bold text-amber-900 underline"
                            >
                              {qtyInCart} in Menu Tray &rarr; Checkout
                            </button>
                            <button
                              type="button"
                              onClick={() => updateQty(dish.id, 1)}
                              className="w-8 h-8 rounded-lg bg-amber-600 text-white font-bold"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Verified Diner Reviews & Rating Submission */}
      <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
              Verified Diner Feedback
            </span>
            <h2 className="text-xl font-serif font-extrabold text-slate-900">
              Client Reviews &amp; Event Testimonials
            </h2>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            Verified by Receipt No (CHF-RCPT-2027-...)
          </span>
        </div>

        {reviews.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((rev) => (
              <div key={rev.id} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-amber-500 text-sm tracking-tight">
                    {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
                  </span>
                  <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                    &#10003; Verified Diner ({rev.receipt_no})
                  </span>
                </div>
                <p className="text-sm text-slate-700 italic">&ldquo;{rev.comment}&rdquo;</p>
                <p className="text-xs font-bold text-slate-900">&mdash; {rev.customer_name}</p>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleReviewSubmit} className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 space-y-3">
          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
            Already Ordered? Leave a Verified Review
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Receipt No (e.g. CHF-RCPT-2027-001) *"
              value={revReceipt}
              onChange={(e) => setRevReceipt(e.target.value)}
              className="border border-slate-300 bg-white rounded-xl px-3 py-2 text-xs uppercase"
              required
            />
            <input
              type="text"
              placeholder="Your Name *"
              value={revName}
              onChange={(e) => setRevName(e.target.value)}
              className="border border-slate-300 bg-white rounded-xl px-3 py-2 text-xs"
              required
            />
            <select
              value={revRating}
              onChange={(e) => setRevRating(Number(e.target.value))}
              className="border border-slate-300 bg-white rounded-xl px-3 py-2 text-xs font-bold"
            >
              <option value={5}>★★★★★ (5/5 Excellent)</option>
              <option value={4}>★★★★☆ (4/5 Great)</option>
              <option value={3}>★★★☆☆ (3/5 Good)</option>
              <option value={2}>★★☆☆☆ (2/5 Fair)</option>
              <option value={1}>★☆☆☆☆ (1/5 Poor)</option>
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Share your experience with the meal or catering service *"
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              className="flex-1 border border-slate-300 bg-white rounded-xl px-3 py-2 text-xs"
              required
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="bg-slate-900 hover:bg-amber-600 text-white font-bold text-xs px-5 py-2 rounded-xl transition shrink-0"
            >
              {submittingReview ? 'Verifying...' : 'Post Review'}
            </button>
          </div>
          {revFeedback && <p className="text-xs font-semibold text-amber-900">{revFeedback}</p>}
        </form>
      </section>

      {/* Full Recipe Popup Modal */}
      {selectedDishModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedDishModal(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 my-8"
            onClick={(e) => e.stopPropagation()}
          >
            {selectedDishModal.cover_image_url && (
              <div className="relative h-64 sm:h-72 bg-slate-900">
                <img
                  src={selectedDishModal.cover_image_url}
                  alt={selectedDishModal.title}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setSelectedDishModal(null)}
                  className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/75 text-white font-bold flex items-center justify-center hover:bg-black"
                >
                  &#10005;
                </button>
              </div>
            )}

            <div className="p-6 sm:p-8 space-y-5 max-h-[75vh] overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
                    {selectedDishModal.category}
                  </span>
                  {selectedDishModal.meal_type && (
                    <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full">
                      {selectedDishModal.meal_type}
                    </span>
                  )}
                  {selectedDishModal.cuisine && (
                    <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full">
                      {selectedDishModal.cuisine}
                    </span>
                  )}
                  {selectedDishModal.main_ingredient && (
                    <span className="text-xs font-semibold bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">
                      {selectedDishModal.main_ingredient}
                    </span>
                  )}
                  <span className="text-xs font-semibold text-slate-600">
                    &#9201; {selectedDishModal.prep_time || '45 mins'} &bull; &#127869; {selectedDishModal.servings || 'Serves 2'}
                  </span>
                </div>

                {!selectedDishModal.cover_image_url && (
                  <button
                    type="button"
                    onClick={() => setSelectedDishModal(null)}
                    className="text-xs font-bold text-slate-500 hover:text-slate-900"
                  >
                    Close &#10005;
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-2xl font-serif font-extrabold text-slate-900">
                  {selectedDishModal.title}
                </h2>
                <span className="text-base font-extrabold text-amber-900 bg-amber-100 px-3.5 py-1 rounded-full self-start sm:self-auto shrink-0">
                  {(Number(selectedDishModal.price_ugx) || 15000).toLocaleString()} UGX
                </span>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Ingredients, Preparation &amp; Chef Notes
                </h3>
                <p className="text-sm sm:text-base text-slate-700 whitespace-pre-line leading-relaxed">
                  {selectedDishModal.content || selectedDishModal.excerpt}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
                {selectedDishModal.video_url && (
                  <a
                    href={selectedDishModal.video_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 text-center bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold py-3 px-4 rounded-xl text-sm transition"
                  >
                    &#9654; Watch Cooking Reel
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => {
                    addToCart(selectedDishModal.id);
                    setSelectedDishModal(null);
                  }}
                  className="flex-1 bg-slate-900 hover:bg-amber-600 text-white font-bold py-3 px-4 rounded-xl text-sm transition"
                >
                  + Add to Menu Tray ({(Number(selectedDishModal.price_ugx) || 15000).toLocaleString()} UGX)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Bottom Tray Bar on Mobile & Desktop */}
      {totalCount > 0 && activeTab !== 'Direct Kitchen Order' && (
        <div className="fixed bottom-4 left-4 right-4 z-40 max-w-2xl mx-auto">
          <div className="bg-slate-950 text-white border-2 border-amber-500 rounded-2xl px-4 py-3.5 shadow-2xl flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-amber-400">
                {totalCount} item{totalCount > 1 ? 's' : ''} in Menu Tray
              </p>
              <p className="text-base font-extrabold">
                {menuTotalUgx.toLocaleString()} UGX
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTray('MENU');
                setActiveTab('Direct Kitchen Order');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs sm:text-sm px-5 py-2.5 rounded-xl transition shadow-md"
            >
              View Tray &rarr;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
