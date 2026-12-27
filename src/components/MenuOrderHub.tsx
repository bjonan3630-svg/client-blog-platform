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

{!dbError && (
          <MenuOrderHub
            dishes={dishes}
            paypalHandle={paypalHandle}
            chefWhatsapp={chefWhatsapp}
          />
        )}

export default function MenuOrderHub({
  dishes,
  paypalHandle,
  chefWhatsapp,
}: MenuOrderHubProps) {
  const [selectedCategory, setSelectedCategory] = useState('All');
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

  const navCategories = ['Recipes', 'Cooking', 'Culture', 'Videos'];

  const filteredDishes =
    selectedCategory === 'All'
      ? dishes
      : selectedCategory === 'Videos'
      ? dishes.filter((d) => d.video_url && d.video_url.trim().length > 0)
      : dishes.filter((d) => (d.category || '').toLowerCase() === selectedCategory.toLowerCase());

  function handleNavClick(tab: string) {
    setSelectedCategory(tab);
    if (tab === 'Videos') {
      const videoEl = document.getElementById('kitchen-videos');
      if (videoEl) {
        videoEl.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }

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

  const totalUgx = cartItems.reduce((sum, item) => sum + Number(item.dish.price_ugx || 15000) * item.qty, 0);
  const usdEquivalent = Math.max(2, Math.round(totalUgx / 3700));
  const itemsSummary = cartItems
    .map((item) => `${item.qty}x ${item.dish.title} (${(Number(item.dish.price_ugx || 15000) * item.qty).toLocaleString()} UGX)`)
    .join(', ');

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    if (cartItems.length === 0) {
      setErrorMsg('Please add at least one dish to your order tray first.');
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
      summary: itemsSummary,
      totalUgx,
      method: paymentMethod,
    });
    setCart({});
  }

  const whatsappText = orderResult
    ? encodeURIComponent(
        `Hello Chef! I just placed order *${orderResult.orderRef}*:\n• Items: ${orderResult.summary}\n• Total: ${orderResult.totalUgx.toLocaleString()} UGX\n• Payment: ${orderResult.method}\n• Name: ${customerName} (${customerPhone})\n• Delivery: ${deliveryLocation}`
      )
    : '';

  const waBase = 'https://wa.' + 'me/';
  const ppBase = 'https://www.paypal.' + 'com/paypalme/';

  return (
    <div className="space-y-8">
      {/* Bon Appetit Style Black Navigation Bar */}
      <nav className="bg-black text-white rounded-xl px-4 py-3.5 shadow-sm overflow-x-auto">
        <div className="flex items-center justify-center gap-6 sm:gap-10 min-w-max">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`text-xs sm:text-sm font-extrabold uppercase tracking-[0.2em] transition ${
              selectedCategory === 'All' ? 'text-amber-400 underline underline-offset-8' : 'text-white hover:text-amber-300'
            }`}
          >
            ALL
          </button>

          {navCategories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => handleNavClick(item)}
              className={`text-xs sm:text-sm font-extrabold uppercase tracking-[0.2em] transition ${
                selectedCategory === item
                  ? 'text-amber-400 underline underline-offset-8'
                  : 'text-white hover:text-amber-300'
              }`}
            >
              {item.toUpperCase()}
            </button>
          ))}
        </div>
      </nav>

      {/* Menu & Stories Grid */}
      {filteredDishes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-700">
            No items posted under <strong>{selectedCategory}</strong> yet.
          </p>
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className="text-xs font-bold text-amber-700 hover:underline"
          >
            Show All Dishes &amp; Stories &rarr;
          </button>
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

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    {qtyInCart === 0 ? (
                      <button
                        type="button"
                        onClick={() => addToCart(dish.id)}
                        className="w-full bg-slate-900 hover:bg-amber-600 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition"
                      >
                        + Add to Order
                      </button>
                    ) : (
                      <div className="w-full flex items-center justify-between bg-amber-50 border border-amber-300 rounded-xl px-3 py-1.5">
                        <button
                          type="button"
                          onClick={() => updateQty(dish.id, -1)}
                          className="w-8 h-8 rounded-lg bg-white border border-slate-300 font-bold text-slate-800"
                        >
                          -
                        </button>
                        <span className="text-sm font-bold text-slate-900">
                          {qtyInCart} in tray ({(qtyInCart * price).toLocaleString()} UGX)
                        </span>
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

      {/* Live Order Tray & Checkout */}
      <section id="order-tray" className="bg-white border-2 border-amber-500 rounded-2xl p-6 shadow-md space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700">Direct Kitchen Order</span>
            <h2 className="text-xl font-extrabold text-slate-900">Your Meal Tray &amp; Delivery Checkout</h2>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">Order Total</p>
            <p className="text-2xl font-extrabold text-amber-700">{totalUgx.toLocaleString()} UGX</p>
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
          <p className="text-sm text-slate-500 bg-slate-50 p-4 rounded-xl">
            Your order tray is empty. Click <strong>+ Add to Order</strong> on any dish above to start your meal order.
          </p>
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
              placeholder="Delivery Area / Street / Landmark *"
              value={deliveryLocation}
              onChange={(e) => setDeliveryLocation(e.target.value)}
              className="border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
              required
            />
            <input
              type="email"
              placeholder="Email Address (Optional, for receipt)"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              className="border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <input
            type="text"
            placeholder="Special cooking instructions or event catering notes (Optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
          />

          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Choose Payment Method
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
                PayPal (~${usdEquivalent} USD)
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
            disabled={submitting || cartItems.length === 0}
            className="w-full bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 text-white font-bold py-3.5 px-6 rounded-xl text-sm transition shadow-sm"
          >
            {submitting
              ? 'Sending Order to Kitchen...'
              : `Place Meal Order (${totalUgx.toLocaleString()} UGX)`}
          </button>
        </form>

        {orderResult && (
          <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-5 space-y-3">
            <p className="text-sm font-bold text-emerald-900">
              Order #{orderResult.orderRef} Received by the Kitchen!
            </p>
            <p className="text-xs text-emerald-800">
              Items: {orderResult.summary} &bull; Total: <strong>{orderResult.totalUgx.toLocaleString()} UGX</strong>
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={`${waBase}${chefWhatsapp}?text=${whatsappText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2.5 rounded-lg"
              >
                Send Order Confirmation on WhatsApp
              </a>
              {orderResult.method === 'PAYPAL' && (
                <a
                  href={`${ppBase}${paypalHandle}/${Math.max(2, Math.round(orderResult.totalUgx / 3700))}USD`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#0070ba] hover:bg-[#005ea6] text-white text-xs font-bold px-4 py-2.5 rounded-lg"
                >
                  Complete PayPal Payment Now
                </a>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
