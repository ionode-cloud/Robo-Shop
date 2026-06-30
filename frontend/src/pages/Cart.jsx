import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiTrash2, FiMinus, FiPlus, FiTag, FiArrowRight,
  FiShoppingBag, FiTruck, FiShield, FiChevronDown, FiChevronUp
} from 'react-icons/fi';
import {
  selectCartItems, selectCartSubtotal, selectCartDiscount, selectCoupon,
  removeFromCart, updateQuantity, applyCoupon, removeCoupon
} from '../store/cartSlice';

/* ── Helpers ── */
function getDeliveryDate() {
  const d = new Date();
  d.setDate(d.getDate() + Math.floor(Math.random() * 3) + 3);
  return d.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function Cart() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const items = useSelector(selectCartItems);
  const subtotal = useSelector(selectCartSubtotal);
  const couponDiscount = useSelector(selectCartDiscount);
  const coupon = useSelector(selectCoupon);

  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState('');
  const [showCoupon, setShowCoupon] = useState(false);

  const shipping = subtotal >= 999 ? 0 : 99;
  const discount = Math.round(subtotal * couponDiscount / 100);
  const productDiscount = items.reduce((sum, item) => {
    const d = item.oldPrice ? (item.oldPrice - item.price) * item.quantity : 0;
    return sum + d;
  }, 0);
  const total = subtotal - discount + shipping;

  const handleApplyCoupon = () => {
    const valid = { 'ROBO10': 10, 'SAVE20': 20, 'IOT15': 15 };
    if (valid[couponInput.toUpperCase()]) {
      dispatch(applyCoupon(couponInput));
      setCouponMsg(`✅ ${couponInput.toUpperCase()} applied! ${valid[couponInput.toUpperCase()]}% discount`);
    } else {
      setCouponMsg('❌ Invalid coupon code');
    }
    setTimeout(() => setCouponMsg(''), 3000);
  };

  /* ── EMPTY STATE ── */
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-[#f1f3f6] flex items-center justify-center">
        <div className="bg-white rounded-sm shadow-sm px-12 py-16 text-center max-w-sm w-full mx-4">
          <div className="w-24 h-24 mx-auto mb-6 flex items-center justify-center rounded-full bg-blue-50">
            <FiShoppingBag className="text-5xl text-blue-500" strokeWidth={1.5} />
          </div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Your cart is empty!</h2>
          <p className="text-sm text-gray-500 mb-6">
            Add items to it now.
          </p>
          <Link
            to="/products"
            className="inline-block bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm px-10 py-3 rounded-lg transition-all duration-300 hover:shadow-glow-blue"
          >
            Shop Now
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f1f3f6] py-5">
      <div className="max-w-6xl mx-auto px-3 sm:px-4">
        <div className="flex flex-col lg:flex-row gap-3 items-start">

          {/* ── LEFT: Cart Items ── */}
          <div className="flex-1 min-w-0 space-y-3">

            {/* Delivery location strip */}
            <div className="bg-white rounded-sm shadow-sm px-5 py-3 flex items-center gap-2">
              <FiTruck className="text-primary-600 text-base shrink-0" />
              <span className="text-sm text-gray-700">
                Deliver to: <span className="font-semibold text-gray-900">Your Location</span>
              </span>
              <button
                onClick={() => navigate('/checkout')}
                className="ml-auto text-xs font-bold text-primary-600 border border-primary-600 px-3 py-1 rounded-lg hover:bg-primary-50 transition"
              >
                CHANGE
              </button>
            </div>

            {/* Items card */}
            <div className="bg-white rounded-sm shadow-sm overflow-hidden">
              <AnimatePresence initial={false}>
                {items.map((item, index) => {
                  const disc = item.discount || (
                    item.oldPrice
                      ? Math.round(((item.oldPrice - item.price) / item.oldPrice) * 100)
                      : null
                  );
                  const deliveryDate = getDeliveryDate();
                  const isHotDeal = disc && disc >= 30;

                  return (
                    <motion.div
                      key={item.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      {index > 0 && <div className="border-t border-gray-100 mx-5" />}

                      <div className="px-5 py-5">
                        {isHotDeal && (
                          <p className="text-xs font-semibold text-[#388E3C] mb-2">🔥 Hot Deal</p>
                        )}

                        <div className="flex gap-4">
                          {/* Image */}
                          <Link to={`/products/${item.id}`} className="shrink-0">
                            <div className="w-24 h-24 border border-gray-100 rounded-sm overflow-hidden flex items-center justify-center bg-gray-50">
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-full h-full object-contain p-2"
                              />
                            </div>
                          </Link>

                          {/* Details */}
                          <div className="flex-1 min-w-0">
                            {/* Category */}
                            {item.category && (
                              <p className="text-[11px] text-gray-400 uppercase tracking-wide font-medium mb-0.5">
                                {item.category}
                              </p>
                            )}

                            {/* Name */}
                            <Link to={`/products/${item.id}`}>
                              <h3 className="text-sm font-medium text-gray-800 hover:text-primary-600 line-clamp-2 leading-snug mb-1 transition-colors">
                                {item.name}
                              </h3>
                            </Link>

                            {/* Rating */}
                            <div className="flex items-center gap-1.5 mb-2">
                              <span className="inline-flex items-center gap-0.5 bg-[#388E3C] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-sm">
                                ★ 4.2
                              </span>
                              <span className="text-[11px] text-gray-400">(1,024)</span>
                            </div>

                            {/* Price row */}
                            <div className="flex flex-wrap items-baseline gap-2 mb-1">
                              {disc && (
                                <span className="text-sm font-bold text-[#388E3C]">↓{disc}%</span>
                              )}
                              {item.oldPrice && (
                                <span className="text-xs text-gray-400 line-through">
                                  ₹{Number(item.oldPrice).toLocaleString('en-IN')}
                                </span>
                              )}
                              <span className="text-base font-bold text-gray-900">
                                ₹{Number(item.price).toLocaleString('en-IN')}
                              </span>
                            </div>

                            {/* Delivery */}
                            <p className="text-xs text-[#388E3C] font-medium mt-1">
                              Delivery by {deliveryDate}
                            </p>
                          </div>
                        </div>

                        {/* Qty + Remove row */}
                        <div className="flex items-center gap-4 mt-4">
                          {/* Qty Stepper */}
                          <div className="flex items-center border border-gray-300 rounded-sm overflow-hidden">
                            <button
                              onClick={() => dispatch(updateQuantity({ id: item.id, quantity: item.quantity - 1 }))}
                              className="w-8 h-8 flex items-center justify-center hover:bg-gray-50 transition text-gray-600 font-bold text-lg"
                            >
                              <FiMinus className="text-sm" />
                            </button>
                            <span className="w-10 h-8 flex items-center justify-center text-sm font-bold text-gray-800 border-x border-gray-300">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => dispatch(updateQuantity({ id: item.id, quantity: item.quantity + 1 }))}
                              className="w-8 h-8 flex items-center justify-center hover:bg-gray-50 transition text-gray-600"
                            >
                              <FiPlus className="text-sm" />
                            </button>
                          </div>

                          {/* Remove */}
                          <button
                            onClick={() => dispatch(removeFromCart(item.id))}
                            className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-red-500 transition uppercase tracking-wide"
                          >
                            <FiTrash2 className="text-sm" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {/* Continue Shopping */}
              <div className="border-t border-gray-100 px-5 py-3 bg-gray-50/40">
                <Link
                  to="/products"
                  className="text-sm font-semibold text-primary-600 hover:underline"
                >
                  ← Continue Shopping
                </Link>
              </div>
            </div>

            {/* Place Order Button (mobile) */}
            <div className="lg:hidden bg-white rounded-sm shadow-sm px-5 py-4">
              <button
                onClick={() => navigate('/checkout')}
                className="w-full bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm py-3 rounded-lg transition-all duration-300 hover:shadow-glow-blue uppercase tracking-wide"
              >
                Place Order
              </button>
            </div>
          </div>

          {/* ── RIGHT: Price Details ── */}
          <div className="w-full lg:w-80 shrink-0 space-y-3">

            {/* Coupon */}
            <div className="bg-white rounded-sm shadow-sm overflow-hidden">
              <button
                onClick={() => setShowCoupon(v => !v)}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition"
              >
                <div className="flex items-center gap-2">
                  <FiTag className="text-primary-600 text-base" />
                  <span className="text-sm font-semibold text-gray-800">Coupons & Offers</span>
                  {coupon && (
                    <span className="bg-green-100 text-green-700 text-[10px] font-bold px-2 py-0.5 rounded-sm">
                      APPLIED
                    </span>
                  )}
                </div>
                {showCoupon ? <FiChevronUp className="text-gray-400" /> : <FiChevronDown className="text-gray-400" />}
              </button>

              <AnimatePresence>
                {showCoupon && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: 'auto' }}
                    exit={{ height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="px-5 pb-4 border-t border-gray-100">
                      {coupon ? (
                        <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-sm px-3 py-2.5 mt-3">
                          <FiTag className="text-green-600" />
                          <span className="text-sm font-semibold text-green-700 flex-1">{coupon} — {couponDiscount}% off</span>
                          <button
                            onClick={() => dispatch(removeCoupon())}
                            className="text-red-400 hover:text-red-600 text-xs font-bold uppercase"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div className="mt-3">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={couponInput}
                              onChange={e => setCouponInput(e.target.value.toUpperCase())}
                              placeholder="Enter coupon code"
                              className="flex-1 text-sm px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary-600"
                            />
                            <button
                              onClick={handleApplyCoupon}
                              className="text-sm font-bold text-primary-600 px-4 py-2 border border-primary-600 rounded-lg hover:bg-primary-50 transition"
                            >
                              Apply
                            </button>
                          </div>
                          {couponMsg && <p className="text-xs mt-2 font-medium">{couponMsg}</p>}
                          <p className="text-xs text-gray-400 mt-1.5">Try: ROBO10, SAVE20, IOT15</p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Price Breakdown */}
            <div className="bg-white rounded-sm shadow-sm px-5 py-5">
              <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">
                Price Details
              </h2>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-700">
                    Price ({items.length} item{items.length > 1 ? 's' : ''})
                  </span>
                  <span className="font-medium">
                    ₹{items.reduce((s, i) => s + (i.oldPrice || i.price) * i.quantity, 0).toLocaleString('en-IN')}
                  </span>
                </div>

                {productDiscount > 0 && (
                  <div className="flex justify-between text-[#388E3C]">
                    <span>Discount</span>
                    <span className="font-medium">− ₹{productDiscount.toLocaleString('en-IN')}</span>
                  </div>
                )}

                {discount > 0 && (
                  <div className="flex justify-between text-[#388E3C]">
                    <span>Coupon Discount</span>
                    <span className="font-medium">− ₹{discount.toLocaleString('en-IN')}</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span className="text-gray-700">Delivery Charges</span>
                  <span className={`font-medium ${shipping === 0 ? 'text-[#388E3C]' : ''}`}>
                    {shipping === 0 ? 'FREE' : `₹${shipping}`}
                  </span>
                </div>

                {shipping > 0 && (
                  <p className="text-xs text-gray-400">
                    Add ₹{(999 - subtotal).toLocaleString('en-IN')} more for free delivery
                  </p>
                )}
              </div>

              <div className="border-t border-dashed border-gray-200 mt-4 pt-4 flex justify-between">
                <span className="font-bold text-gray-900">Total Amount</span>
                <span className="font-bold text-gray-900">
                  ₹{(total - discount + discount).toLocaleString('en-IN')}
                </span>
              </div>

              {(productDiscount + discount) > 0 && (
                <p className="text-sm text-[#388E3C] font-semibold mt-3">
                  You will save ₹{(productDiscount + discount).toLocaleString('en-IN')} on this order
                </p>
              )}
            </div>

            {/* Safe Payment strip */}
            <div className="flex items-center gap-2 px-1">
              <FiShield className="text-gray-400 text-sm shrink-0" />
              <span className="text-xs text-gray-400">
                Safe and Secure Payments. Easy returns. 100% Authentic products.
              </span>
            </div>

            {/* Place Order CTA */}
            <button
              onClick={() => navigate('/checkout')}
              className="hidden lg:flex w-full items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm py-4 rounded-lg transition-all duration-300 hover:shadow-glow-blue uppercase tracking-wide"
            >
              Place Order <FiArrowRight />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
