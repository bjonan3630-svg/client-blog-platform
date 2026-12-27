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

export default function MenuOrderHub({
  dishes,
  paypalHandle,
  chefWhatsapp,
}: MenuOrderHubProps) {
  const [activeTab, setActiveTab] = useState('Recipes');
  const [cart, setCart] = useState<Record<number, number>>({});
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'MOMO_CARD' | 'PAYPAL' | 'CASH_ON_DELIVERY'>('MOMO_CARD');
  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState<{
    orderRef: string;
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
  const totalUgx = cartItems.reduce((sum, item) => sum + Number(item.dish.price_ugx || 15000) * item.qty, 0);
  const isCustomRequest = cartItems.length === 0;

  const menuSummary = cartItems
    .map((item) => `${item.qty}x ${item.dish.title} (${(Number(item.dish.price_ugx || 15000) * item.qty).toLocaleString()} UGX)`)
    .join(', ');

  const finalSummary = isCustomRequest
    ? `Custom Meal / Catering Request: ${notes.trim()}`
    : notes.trim()
    ? `${menuSummary} | Notes: ${notes.trim()}`
    : menuSummary;

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    if (isCustomRequest && !notes.trim()) {
      setErrorMsg('Please describe your custom meal, event date, or guest count below—or add a dish from the menu.');
      return;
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
        items_summary: finalSummary,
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
      summary: finalSummary,
      totalUgx,
      method: paymentMethod,
    });
    setCart({});
  }

  const whatsappText = orderResult
    ? encodeURIComponent(
        `Hello Chef! I just sent request *${orderResult.orderRef}*:\n• Details: ${orderResult.summary}\n• Total: ${
          orderResult.totalUgx > 0 ? `${orderResult.totalUgx.toLocaleString()} UGX` : 'Quote Requested'
        }\n• Preferred Payment: ${orderResult.method}\n• Name: ${customerName} (${customerPhone})\n• Location: ${deliveryLocation}`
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

      {/* Tab View 1: Direct Kitchen Order & Custom Catering Request */}
      {activeTab === 'Direct Kitchen Order' ? (
        <section id="order-tray" className="bg-white border-2 border-amber-500 rounded-2xl p-6 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                Direct Kitchen Order &amp; Custom Catering
              </span>
              <h2 className="text-xl font-extrabold text-slate-900">
                {isCustomRequest ? 'Custom Meal or Event Catering Request' : 'Your Meal Tray & Delivery Checkout'}
              </h2>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Order Total</p>
              <p className="text-2xl font-extrabold text-amber-700">
                {totalUgx > 0 ? `${totalUgx.toLocaleString()} UGX` : 'Custom Quote'}
              </p>
            </div>
          </div>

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
            <div className="text-sm text-amber-950 bg-amber-50 border border-amber-200 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>
                Ordering a <strong>custom dish, private dinner, or event catering</strong>? Describe what you need below—or add ready dishes from the menu.
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('Recipes')}
                className="text-xs font-bold text-amber-800 hover:underline self-start sm:self-auto shrink-0"
              >
                Browse Menu &rarr;
              </button>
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

            <textarea
              rows={3}
              placeholder={
                isCustomRequest
                  ? 'Describe your custom meal order, event date, number of guests, or preferred dishes *'
                  : 'Special cooking instructions or extra event catering notes (Optional)'
              }
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
              required={isCustomRequest}
            />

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
                : isCustomRequest
                ? 'Submit Custom Meal / Catering Request'
                : `Place Meal Order (${totalUgx.toLocaleString()} UGX)`}
            </button>
          </form>

          {orderResult && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-5 space-y-3">
              <p className="text-sm font-bold text-emerald-900">
                Request #{orderResult.orderRef} Received by the Kitchen!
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
                  Send Details on WhatsApp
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
                            + Add to Order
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
                              onClick={() => setActiveTab('Direct Kitchen Order')}
                              className="text-xs font-bold text-amber-900 underline"
                            >
                              {qtyInCart} in tray &rarr; Checkout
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
