import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  FiTrash2, FiMinus, FiPlus, FiTag, FiArrowRight,
  FiShoppingBag, FiShield, FiChevronDown, FiChevronUp
} from 'react-icons/fi';
import {
  selectCartItems, selectCartSubtotal, selectCartDiscount, selectCoupon,
  removeFromCart, updateQuantity, applyCoupon, removeCoupon
} from '../store/cartSlice';
import api, { getMediaUrl } from '../lib/api';
import { getSocket } from '../lib/socket';
import { computeExtraFees } from '../utils/extraFees';
import { getProductPath } from '../utils/productUrl';

export default function Cart() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const items = useSelector(selectCartItems);
  const subtotal = useSelector(selectCartSubtotal);
  const couponDiscount = useSelector(selectCartDiscount);
  const coupon = useSelector(selectCoupon);

  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState({ text: '', type: '' });
  const [showCoupon, setShowCoupon] = useState(false);
  const [shippingFee, setShippingFee] = useState(0);
  const [extraFees, setExtraFees] = useState([]);

  useEffect(() => {
    const loadPriceData = async () => {
      try {
        const [feesRes, settingsRes] = await Promise.allSettled([
          api.get('/price-details'),
          api.get('/delivery-settings'),
        ]);

        if (feesRes.status === 'fulfilled') {
          setExtraFees(feesRes.value.data?.fees || []);
        }

        if (settingsRes.status === 'fulfilled') {
          const s = settingsRes.value.data?.settings;
          if (s?.isCustomShippingConfigured && Number(s.shippingCharge) > 0) {
            const minFree = Number(s.freeDeliveryMinOrder) || 0;
            setShippingFee(minFree > 0 && subtotal >= minFree ? 0 : Math.max(0, Number(s.shippingCharge) || 0));
          } else {
            setShippingFee(0);
          }
        } else {
          setShippingFee(0);
        }
      } catch (err) {
        console.error('Failed to load cart fees:', err);
        setShippingFee(0);
      }
    };
    loadPriceData();
    const socket = getSocket();
    const onPriceUpdate = () => loadPriceData();
    socket.on('price_details_update', onPriceUpdate);
    socket.on('delivery_settings_update', onPriceUpdate);
    return () => {
      socket.off('price_details_update', onPriceUpdate);
      socket.off('delivery_settings_update', onPriceUpdate);
    };
  }, [subtotal]);

  const discount = couponDiscount;
  const productDiscount = items.reduce((sum, item) => {
    const d = item.oldPrice && item.oldPrice > item.price ? (item.oldPrice - item.price) * item.quantity : 0;
    return sum + d;
  }, 0);

  const { breakdown: extraFeesBreakdown, total: extraFeesTotal } = computeExtraFees(subtotal, extraFees, 'all');
  const grandTotal = Math.max(0, subtotal - discount + shippingFee + extraFeesTotal);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    try {
      const { data } = await api.get(`/coupons/validate?code=${encodeURIComponent(couponInput.trim())}`);
      dispatch(applyCoupon({
        code: data.code,
        type: data.type,
        value: data.value
      }));
      const label = data.type === 'percentage' ? `${data.value}% OFF` : `₹${data.value} OFF`;
      setCouponMsg({ text: `✅ Coupon ${data.code} applied successfully (${label})!`, type: 'success' });
    } catch {
      // Fallback local coupon check
      const validCoupons = { 'ROBO10': 10, 'SAVE20': 20, 'IOT15': 15 };
      const val = validCoupons[couponInput.trim().toUpperCase()];
      if (val) {
        dispatch(applyCoupon({ code: couponInput.trim().toUpperCase(), type: 'percentage', value: val }));
        setCouponMsg({ text: `✅ Coupon ${couponInput.trim().toUpperCase()} applied successfully (${val}% OFF)!`, type: 'success' });
      } else {
        setCouponMsg({ text: '❌ Invalid or expired coupon code.', type: 'error' });
      }
    }
  };

  const handleProceedToCheckout = () => {
    const profile = localStorage.getItem('user_profile');
    if (!profile) {
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { type: 'error', message: 'Please sign in to proceed with your checkout.' }
      }));
      window.dispatchEvent(new CustomEvent('openAuthModal', { detail: { tab: 'login', redirectTo: '/checkout' } }));
    } else {
      navigate('/checkout');
    }
  };

  /* ── EMPTY STATE ── */
  if (items.length === 0) {
    return (
      <div className="min-h-[75vh] bg-[#f1f3f6] flex items-center justify-center py-12 px-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200/70 p-8 sm:p-10 text-center max-w-md w-full">
          <div className="w-16 h-16 mx-auto mb-4 flex items-center justify-center rounded-full bg-sky-50 text-[#005274]">
            <FiShoppingBag className="text-3xl" />
          </div>
          <h2 className="font-display font-black text-xl sm:text-2xl text-gray-900 mb-2">Your Cart is Empty</h2>
          <p className="text-xs sm:text-sm text-gray-500 mb-6">
            Looks like you haven't added any components to your cart yet.
          </p>
          <Link
            to="/products"
            className="bg-[#005274] hover:bg-[#00415c] text-white text-xs sm:text-sm font-bold px-8 py-3 rounded-xl inline-block transition shadow-sm"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  const totalCount = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <>
      <div className="min-h-screen bg-[#f1f3f6] py-5 pb-24 lg:pb-8">
        <div className="max-w-6xl mx-auto px-3 sm:px-4">
          <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5">
            <h1 className="font-display font-black text-xl sm:text-2xl text-gray-900">
              Shopping Cart <span className="text-sm sm:text-base font-bold text-gray-500">({totalCount} {totalCount === 1 ? 'Item' : 'Items'})</span>
            </h1>
            <Link
              to="/products"
              className="text-xs sm:text-sm font-bold text-[#005274] hover:underline shrink-0"
            >
              + Continue Shopping
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* ── LEFT: Items List ── */}
            <div className="lg:col-span-8 bg-white rounded-xl shadow-sm border border-gray-200/70 overflow-hidden divide-y divide-gray-100">
              {items.map((item) => {
                const itemId = item.cartKey || item.id || item._id;
                const maxStock = item.stockQty !== undefined ? Number(item.stockQty) : 100;
                return (
                  <div key={itemId} className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                    {/* Top / Left: Image + Details */}
                    <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                      <Link to={getProductPath(item)} className="w-16 h-16 sm:w-20 sm:h-20 bg-gray-50 rounded-xl border border-gray-100 p-1 shrink-0 flex items-center justify-center">
                        <img
                          src={getMediaUrl(item.image) || '/favicon.svg'}
                          alt={item.name}
                          onError={(e) => { e.target.src = '/favicon.svg'; }}
                          className="w-full h-full object-contain"
                        />
                      </Link>

                      <div className="flex-1 min-w-0">
                        {item.category && (
                          <span className="text-[10px] font-extrabold text-[#005274] uppercase tracking-wider block">
                            {item.category}
                          </span>
                        )}
                        <Link to={getProductPath(item)}>
                          <h3 className="font-semibold text-gray-900 text-xs sm:text-sm hover:text-[#005274] transition line-clamp-2 leading-snug">
                            {item.name}
                          </h3>
                        </Link>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="font-bold text-gray-900 text-xs sm:text-sm tabular-nums">
                            ₹{Number(item.price).toLocaleString('en-IN')}
                          </span>
                          {item.oldPrice && item.oldPrice > item.price && (
                            <span className="text-gray-400 text-[11px] line-through tabular-nums">
                              ₹{Number(item.oldPrice).toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bottom / Right: Quantity Stepper + Subtotal & Remove */}
                    <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                      {/* Quantity Stepper */}
                      <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden bg-white">
                        <button
                          type="button"
                          onClick={() => dispatch(updateQuantity({ id: itemId, quantity: item.quantity - 1 }))}
                          className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 text-gray-600 font-bold text-xs"
                          aria-label="Decrease quantity"
                        >
                          <FiMinus />
                        </button>
                        <span className="w-8 text-center text-xs font-bold text-gray-900 tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (item.quantity >= maxStock) {
                              window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'error', message: `Only ${maxStock} items available in stock.` } }));
                              return;
                            }
                            dispatch(updateQuantity({ id: itemId, quantity: item.quantity + 1 }));
                          }}
                          className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 text-gray-600 font-bold text-xs"
                          aria-label="Increase quantity"
                        >
                          <FiPlus />
                        </button>
                      </div>

                      {/* Subtotal & Remove */}
                      <div className="text-right shrink-0 min-w-[76px]">
                        <span className="font-black text-gray-900 text-sm sm:text-base block tabular-nums">
                          ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                        </span>
                        <button
                          type="button"
                          onClick={() => dispatch(removeFromCart(itemId))}
                          className="text-gray-400 hover:text-rose-500 text-[11px] font-semibold inline-flex items-center gap-1 mt-0.5 transition-colors"
                        >
                          <FiTrash2 className="text-[11px]" /> Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── RIGHT: Sticky Order Summary & Coupon ── */}
            <div className="lg:col-span-4 space-y-3 lg:sticky lg:top-36">
              {/* Coupon Box */}
              <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200/70">
                <div className="flex items-center justify-between cursor-pointer" onClick={() => setShowCoupon(!showCoupon)}>
                  <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5 uppercase tracking-wide">
                    <FiTag className="text-[#005274]" /> Apply Promo Code
                  </span>
                  {showCoupon ? <FiChevronUp className="text-gray-500" /> : <FiChevronDown className="text-gray-500" />}
                </div>

                {showCoupon && (
                  <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                    {coupon ? (
                      <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 p-2.5 rounded-lg text-xs font-bold text-emerald-800">
                        <span>✓ Code {coupon} Applied!</span>
                        <button type="button" onClick={() => dispatch(removeCoupon())} className="text-rose-500 hover:underline text-[11px]">
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={e => setCouponInput(e.target.value.toUpperCase())}
                          placeholder="Enter ROBO10, SAVE20"
                          className="flex-1 min-w-0 px-3 py-2 text-xs font-semibold bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-[#005274]"
                        />
                        <button
                          type="button"
                          onClick={handleApplyCoupon}
                          className="bg-[#005274] hover:bg-[#00415c] text-white text-xs py-2 px-4 rounded-lg font-bold transition shrink-0"
                        >
                          Apply
                        </button>
                      </div>
                    )}

                    {couponMsg.text && (
                      <p className={`text-[11px] font-bold ${couponMsg.type === 'success' ? 'text-emerald-600' : 'text-rose-500'}`}>
                        {couponMsg.text}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Price Details */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200/70 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50/90 border-b border-gray-200/70">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 bg-[#005274] text-white">
                      ₹
                    </span>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wide">
                      Order Summary
                    </h3>
                  </div>
                  <span className="text-[11px] font-bold bg-white border border-gray-200 text-slate-600 px-2.5 py-0.5 rounded-full">
                    {totalCount} {totalCount === 1 ? 'Item' : 'Items'}
                  </span>
                </div>

                <div className="p-4 space-y-2.5 text-xs sm:text-sm">
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-gray-900 tabular-nums">₹{subtotal.toLocaleString('en-IN')}</span>
                  </div>

                  {productDiscount > 0 && (
                    <div className="flex justify-between text-emerald-600 font-semibold">
                      <span>Product Savings</span>
                      <span className="tabular-nums">− ₹{productDiscount.toLocaleString('en-IN')}</span>
                    </div>
                  )}

                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-600 font-semibold">
                      <span>Coupon Discount</span>
                      <span className="tabular-nums">− ₹{discount.toLocaleString('en-IN')}</span>
                    </div>
                  )}

                  {shippingFee > 0 && (
                    <div className="flex justify-between items-center text-gray-600">
                      <span>Delivery Charges</span>
                      <span className="font-semibold text-gray-900 tabular-nums">₹{shippingFee.toLocaleString('en-IN')}</span>
                    </div>
                  )}

                  {extraFeesBreakdown.map((fee) => (
                    <div key={fee._id || fee.name} className="flex justify-between items-center text-gray-600">
                      <div className="flex flex-col">
                        <span>{fee.name}</span>
                        {fee.type === 'percentage' && !fee.waived && (
                          <span className="text-[10px] text-gray-400 font-medium">{fee.value}% of subtotal</span>
                        )}
                      </div>
                      {fee.waived ? (
                        <span className="text-[11px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          FREE
                        </span>
                      ) : (
                        <span className="font-semibold text-gray-900 tabular-nums">₹{fee.amount.toLocaleString('en-IN')}</span>
                      )}
                    </div>
                  ))}

                  <div className="pt-3 border-t border-dashed border-gray-200">
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900">Grand Total</span>
                      <span className="font-black text-lg text-slate-900 tabular-nums">₹{grandTotal.toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleProceedToCheckout}
                    className="hidden lg:flex w-full py-3.5 bg-[#005274] hover:bg-[#00415c] text-white font-bold text-sm rounded-xl transition shadow-sm items-center justify-center gap-2 uppercase tracking-wide mt-2"
                  >
                    Proceed to Checkout <FiArrowRight />
                  </button>
                </div>

                <div className="bg-gray-50/80 border-t border-gray-100 px-4 py-2.5 flex items-center justify-center gap-1.5 text-[11px] text-gray-500 font-medium">
                  <FiShield className="text-emerald-600 shrink-0" />
                  100% Encrypted &amp; Safe Checkout
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ════ FIXED BOTTOM CHECKOUT BAR (MOBILE / TABLET) ════ */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-gray-200 px-3 sm:px-4 py-2.5 z-40 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <div className="max-w-6xl mx-auto flex items-center gap-3">
          <div className="shrink-0">
            <span className="text-[10px] text-gray-500 font-semibold block leading-none">Total</span>
            <span className="font-black text-base text-slate-900 tabular-nums">₹{grandTotal.toLocaleString('en-IN')}</span>
          </div>
          <button
            type="button"
            onClick={handleProceedToCheckout}
            className="flex-1 py-3 px-4 bg-[#005274] hover:bg-[#00415c] text-white font-bold text-xs sm:text-sm rounded-xl transition shadow-md flex items-center justify-center gap-2 uppercase tracking-wide"
          >
            Proceed to Checkout <FiArrowRight />
          </button>
        </div>
      </div>
    </>
  );
}
