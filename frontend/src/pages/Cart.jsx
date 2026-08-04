import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiTrash2, FiMinus, FiPlus, FiTag, FiArrowRight,
  FiShoppingBag, FiTruck, FiShield, FiChevronDown, FiChevronUp, FiCheck
} from 'react-icons/fi';
import {
  selectCartItems, selectCartSubtotal, selectCartDiscount, selectCoupon,
  removeFromCart, updateQuantity, applyCoupon, removeCoupon
} from '../store/cartSlice';
import api, { getMediaUrl } from '../lib/api';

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
  const [shippingFee, setShippingFee] = useState(40);

  useEffect(() => {
    // Delivery fee check based on subtotal free shipping rule (₹500 min)
    if (subtotal >= 500) {
      setShippingFee(0);
    } else {
      setShippingFee(40);
    }
  }, [subtotal]);

  const discount = couponDiscount;
  const productDiscount = items.reduce((sum, item) => {
    const d = item.oldPrice && item.oldPrice > item.price ? (item.oldPrice - item.price) * item.quantity : 0;
    return sum + d;
  }, 0);

  const grandTotal = Math.max(0, subtotal - discount + shippingFee);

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
    const token = localStorage.getItem('user_token');
    if (!token) {
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { type: 'error', message: 'Please sign in to proceed with your checkout.' }
      }));
      window.dispatchEvent(new CustomEvent('openAuthModal', { detail: { tab: 'login' } }));
    } else {
      navigate('/checkout');
    }
  };

  /* ── EMPTY STATE ── */
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4">
        <div className="bg-white rounded-3xl shadow-xs border border-gray-100 p-8 sm:p-12 text-center max-w-md w-full">
          <div className="w-20 h-20 mx-auto mb-5 flex items-center justify-center rounded-full bg-blue-50 text-primary-600">
            <FiShoppingBag className="text-4xl" />
          </div>
          <h2 className="font-display font-black text-2xl text-gray-900 mb-2">Your Cart is Empty</h2>
          <p className="text-xs text-gray-400 mb-6">
            Looks like you haven't added any components to your cart yet.
          </p>
          <Link
            to="/products"
            className="btn-primary text-xs font-bold px-8 py-3 rounded-xl inline-block"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/60 py-6">
      <div className="container-custom">
        <h1 className="font-display font-black text-2xl sm:text-3xl text-gray-900 mb-6">
          Shopping Cart ({items.reduce((s, i) => s + i.quantity, 0)} Items)
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ── LEFT: Items List ── */}
          <div className="lg:col-span-8 bg-white rounded-3xl shadow-xs border border-gray-100 overflow-hidden divide-y divide-gray-100">
            {items.map((item) => {
              const itemId = item.id || item._id;
              const maxStock = item.stockQty !== undefined ? Number(item.stockQty) : 100;
              return (
                <div key={itemId} className="p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  {/* Image */}
                  <Link to={`/products/${itemId}`} className="w-20 h-20 bg-gray-50 rounded-2xl border border-gray-100 p-1 shrink-0 flex items-center justify-center">
                    <img src={getMediaUrl(item.image)} alt={item.name} className="w-full h-full object-contain" />
                  </Link>

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    {item.category && (
                      <span className="text-[10px] font-extrabold text-primary-600 uppercase tracking-wider block">
                        {item.category}
                      </span>
                    )}
                    <Link to={`/products/${itemId}`}>
                      <h3 className="font-semibold text-gray-900 text-sm hover:text-primary-600 transition truncate">
                        {item.name}
                      </h3>
                    </Link>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="font-bold text-gray-900 text-sm">
                        ₹{Number(item.price).toLocaleString('en-IN')}
                      </span>
                      {item.oldPrice && item.oldPrice > item.price && (
                        <span className="text-gray-400 text-xs line-through">
                          ₹{Number(item.oldPrice).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quantity Stepper */}
                  <div className="flex items-center border-2 border-gray-200 rounded-xl overflow-hidden bg-white">
                    <button
                      onClick={() => dispatch(updateQuantity({ id: itemId, quantity: item.quantity - 1 }))}
                      className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 text-gray-600 font-bold text-sm"
                    >
                      <FiMinus />
                    </button>
                    <span className="w-8 text-center text-xs font-bold text-gray-900">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => {
                        if (item.quantity >= maxStock) {
                          window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'error', message: `Only ${maxStock} items available in stock.` } }));
                          return;
                        }
                        dispatch(updateQuantity({ id: itemId, quantity: item.quantity + 1 }));
                      }}
                      className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 text-gray-600 font-bold text-sm"
                    >
                      <FiPlus />
                    </button>
                  </div>

                  {/* Subtotal & Remove */}
                  <div className="text-right shrink-0">
                    <span className="font-black text-gray-900 text-base block">
                      ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                    </span>
                    <button
                      onClick={() => dispatch(removeFromCart(itemId))}
                      className="text-gray-400 hover:text-red-500 text-xs font-semibold flex items-center gap-1 ml-auto mt-1"
                    >
                      <FiTrash2 /> Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── RIGHT: Sticky Order Summary & Coupon ── */}
          <div className="lg:col-span-4 space-y-4 sticky top-24">
            {/* Coupon Box */}
            <div className="bg-white rounded-3xl p-5 shadow-xs border border-gray-100">
              <div className="flex items-center justify-between cursor-pointer" onClick={() => setShowCoupon(!showCoupon)}>
                <span className="text-xs font-extrabold text-gray-800 flex items-center gap-1.5 uppercase tracking-wide">
                  <FiTag className="text-primary-600" /> Apply Promo Code
                </span>
                {showCoupon ? <FiChevronUp /> : <FiChevronDown />}
              </div>

              {showCoupon && (
                <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                  {coupon ? (
                    <div className="flex items-center justify-between bg-emerald-50 p-2.5 rounded-xl text-xs font-bold text-emerald-800">
                      <span>✓ Code {coupon} Applied!</span>
                      <button onClick={() => dispatch(removeCoupon())} className="text-red-500 hover:underline text-[10px]">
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
                        className="flex-1 px-3 py-2 text-xs font-semibold bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-primary-500"
                      />
                      <button
                        onClick={handleApplyCoupon}
                        className="btn-primary text-xs py-2 px-4 rounded-xl font-bold"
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
            <div className="bg-white rounded-3xl p-6 shadow-xs border border-gray-100 space-y-4">
              <h3 className="font-display font-black text-gray-900 text-sm uppercase tracking-wider">
                Order Summary
              </h3>

              <div className="space-y-2.5 text-xs text-gray-600">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-bold text-gray-900">₹{subtotal.toLocaleString('en-IN')}</span>
                </div>

                {productDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-semibold">
                    <span>Product Savings</span>
                    <span>- ₹{productDiscount.toLocaleString('en-IN')}</span>
                  </div>
                )}

                {discount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-semibold">
                    <span>Coupon Discount</span>
                    <span>- ₹{discount.toLocaleString('en-IN')}</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span>Delivery Charges</span>
                  <span className={`font-bold ${shippingFee === 0 ? 'text-emerald-600' : 'text-gray-900'}`}>
                    {shippingFee === 0 ? 'FREE' : `₹${shippingFee}`}
                  </span>
                </div>

                <div className="pt-3 border-t border-gray-100 flex justify-between text-base font-black text-gray-900">
                  <span>Grand Total</span>
                  <span>₹{grandTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <button
                onClick={handleProceedToCheckout}
                className="w-full py-4 bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm rounded-xl transition shadow-md flex items-center justify-center gap-2 uppercase tracking-wide"
              >
                Proceed to Checkout <FiArrowRight />
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-gray-400 font-semibold pt-1">
                <FiShield className="text-emerald-600" />
                100% Encrypted &amp; Safe Checkout
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
