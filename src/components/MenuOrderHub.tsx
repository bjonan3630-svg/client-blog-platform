'use client';

import { useState } from 'react';

export interface Dish {
  id: number;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  category: string;
  cover_image_url: string | null;
  video_url?: string | null;
  price_ugx: number;
}

interface MenuOrderHubProps {
  dishes: Dish[];
  paypalHandle: string;
  chefWhatsapp: string;
}

type OrderTrayType = 'MENU' | 'CUSTOM_MEAL' | 'CATERING';

export default function MenuOrderHub({
  dishes,
  paypalHandle,
  chefWhatsapp,
}: MenuOrderHubProps) {
  const [activeTab, setActiveTab] = useState('Recipes');
  const [activeTray, setActiveTray] = useState<OrderTrayType>('MENU');
  const [cart, setCart] = useState<Record<number, number>>({});

  // Shared customer details
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'MOMO_CARD' | 'PAYPAL' | 'CASH_ON_DELIVERY'>('MOMO_CARD');

  // Tray-specific details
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
    trayLabel: string;
    summary: string;
    totalUgx: number;
    method: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const navTabs = ['Recipes', 'Cooking', 'Culture', 'Videos', 'Direct Kitchen Order'];

  const filteredDishes =
    activeTab === 'Videos'
      ? dishes.filter((d) => d.video_url && d.video_url.trim().length > 0)
      : dishes.filter((d) => (d.category || '').toLowerCase() === activeTab.toLowerCase());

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
      trayLabel,
      summary: itemsSummary,
      totalUgx,
      method: paymentMethod,
    });

    if (activeTray === 'MENU') setCart({});
  }

  const whatsappText = orderResult
    ? encodeURIComponent(
        `Hello Chef! New *${orderResult.trayLabel}* (#${orderResult.orderRef}):\n• Details: ${orderResult.summary}\n• Total: ${
          orderResult.totalUgx > 0 ? `${orderResult.totalUgx.toLocaleString()} UGX` : 'Quote Requested'
        }\n• Payment: ${orderResult.method}\n• Name: ${customerName} (${customerPhone})\n• Location: ${deliveryLocation}`
      )
    : '';

  const waBase = 'https://wa.' + 'me/';
  const ppBase = 'https://www.paypal.' + 'com/paypalme/';

  return (
    <div className="space-y-8">
      {/* Black Editorial Navigation Bar */}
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

      {/* Tab View 1: Three Order Trays */}
      {activeTab === 'Direct Kitchen Order' ? (
        <section id="order-tray" className="space-y-6">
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
                Request a personalized dish, dietary prep, or family meal cooked to order.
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
                Book the chef for private dinners, birthdays, weddings, or office events.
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
                <p className="text-xs text-slate-500">Estimated Total</p>
                <p className="text-2xl font-extrabold text-amber-700">
                  {activeTray === 'MENU' ? `${menuTotalUgx.toLocaleString()} UGX` : 'Chef Quote'}
                </p>
              </div>
            </div>

            {/* Tray 1 Specific Fields */}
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

            {/* Tray 2 Specific Fields */}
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

            {/* Tray 3 Specific Fields */}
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

            {/* Shared Customer & Payment Form */}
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
                  ? 'Submit Custom Meal Request'
                  : 'Request Event Catering Quote'}
              </button>
            </form>

            {orderResult && (
              <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-5 space-y-3">
                <p className="text-sm font-bold text-emerald-900">
                  {orderResult.trayLabel} #{orderResult.orderRef} Received by the Kitchen!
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
                    Confirm via WhatsApp
                  </a>
                  {orderResult.method === 'PAYPAL' && (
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
      ) : (
        /* Tab View 2: Recipes, Cooking, Culture, or Videos Grid */
        <>
          {filteredDishes.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-700">
                No items posted under <strong>{activeTab}</strong> yet.
              </p>
              <p className="text-xs text-slate-500">
                Log into <strong>Chef Kitchen Login</strong> to add dishes or reels under {activeTab}.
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
                    {dish.cover_image_url ? (
                      <img
                        src={dish.cover_image_url}
                        alt={dish.title}
                        className="w-full h-52 object-cover"
                      />
                    ) : (
                      <div className="w-full h-36 bg-gradient-to-r from-slate-900 to-amber-900 flex items-center justify-center text-amber-200 text-xs font-bold uppercase tracking-widest">
                        {dish.category}
                      </div>
                    )}

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
                            {dish.category}
                          </span>
                          <span className="text-sm font-extrabold text-slate-900 bg-amber-100 px-3 py-1 rounded-full">
                            {price.toLocaleString()} UGX
                          </span>
                        </div>
                        <h3 className="text-lg font-bold mt-2 text-slate-900">{dish.title}</h3>
                        <p className="text-sm text-slate-600 mt-1.5 line-clamp-3">
                          {dish.excerpt || dish.content}
                        </p>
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
    </div>
  );
}
