import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiX, FiShoppingBag, FiTrash2, FiMinus, FiPlus,
  FiArrowRight, FiCheck, FiTruck, FiShield
} from 'react-icons/fi';
import {
  selectCartItems, selectCartSubtotal, selectIsCartDrawerOpen,
  closeDrawer, removeFromCart, updateQuantity
} from '../../store/cartSlice';
import { getMediaUrl } from '../../lib/api';
import { getProductPath } from '../../utils/productUrl';

export default function CartDrawer({ onAuthOpen }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isOpen = useSelector(selectIsCartDrawerOpen);
  const items = useSelector(selectCartItems);
  const subtotal = useSelector(selectCartSubtotal);

  const FREE_SHIPPING_MIN = 500;
  const progressPercent = Math.min(100, Math.round((subtotal / FREE_SHIPPING_MIN) * 100));
  const amountNeeded = Math.max(0, FREE_SHIPPING_MIN - subtotal);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        dispatch(closeDrawer());
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, dispatch]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  const handleCheckoutClick = () => {
    dispatch(closeDrawer());
    const profile = localStorage.getItem('user_profile');
    if (!profile) {
      if (onAuthOpen) onAuthOpen('login', '/checkout');
      else window.dispatchEvent(new CustomEvent('openAuthModal', { detail: { tab: 'login', redirectTo: '/checkout' } }));
    } else {
      navigate('/checkout');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => dispatch(closeDrawer())}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[998]"
          />

          {/* Slide-over Right Drawer */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="fixed top-0 right-0 h-full w-full sm:w-[420px] bg-white z-[999] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* ── Header ── */}
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-sky-50 text-[#005274] flex items-center justify-center font-bold">
                  <FiShoppingBag className="text-base" />
                </div>
                <div>
                  <h2 className="font-display font-black text-gray-900 text-base leading-tight">
                    Your Shopping Cart
                  </h2>
                  <p className="text-[11px] text-gray-400 font-medium">
                    {items.reduce((s, i) => s + i.quantity, 0)} {items.length === 1 ? 'item' : 'items'} added
                  </p>
                </div>
              </div>

              <button
                onClick={() => dispatch(closeDrawer())}
                className="w-8 h-8 rounded-full bg-gray-50 hover:bg-red-50 hover:text-red-500 text-gray-400 flex items-center justify-center transition-colors"
                aria-label="Close cart drawer"
              >
                <FiX className="text-base" />
              </button>
            </div>

            {/* ── Free Shipping Progress Bar ── */}
            {amountNeeded > 0 && (
              <div className="px-5 py-2.5 bg-sky-50/70 border-b border-sky-100 shrink-0">
                <div className="flex items-center justify-between text-xs font-semibold text-gray-700 mb-1.5">
                  <span className="flex items-center gap-1 text-[#005274]">
                    <FiTruck className="text-sm" />
                    Add <strong className="text-gray-900">₹{amountNeeded.toLocaleString('en-IN')}</strong> for FREE Delivery
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{progressPercent}%</span>
                </div>
                <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-[#005274] h-full transition-all duration-300 rounded-full"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            {/* ── Items List ── */}
            <div className="flex-1 overflow-y-auto p-5 divide-y divide-gray-100">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-20 h-20 rounded-full bg-sky-50 flex items-center justify-center mb-4 text-[#005274]">
                    <FiShoppingBag className="text-4xl" />
                  </div>
                  <h3 className="font-display font-bold text-gray-800 text-base mb-1">Your cart is empty</h3>
                  <p className="text-xs text-gray-400 mb-6 max-w-xs">
                    Explore our electronics catalog and start adding components to your project.
                  </p>
                  <button
                    onClick={() => dispatch(closeDrawer())}
                    className="bg-[#005274] hover:bg-[#00415c] text-white text-xs px-6 py-2.5 rounded-xl font-bold transition"
                  >
                    Start Shopping
                  </button>
                </div>
              ) : (
                items.map((item) => {
                  const itemId = item.cartKey || item.id || item._id;
                  const maxStock = item.stockQty !== undefined ? Number(item.stockQty) : 100;
                  return (
                    <div key={itemId} className="py-4 first:pt-0 last:pb-0 flex gap-3">
                      {/* Image */}
                      <Link
                        to={getProductPath(item)}
                        onClick={() => dispatch(closeDrawer())}
                        className="w-20 h-20 bg-gray-50 border border-gray-100 rounded-xl p-1 shrink-0 flex items-center justify-center overflow-hidden group"
                      >
                        <img
                          src={getMediaUrl(item.image) || '/favicon.svg'}
                          alt={item.name}
                          onError={(e) => { e.target.src = '/favicon.svg'; }}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                        />
                      </Link>

                      {/* Info */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={getProductPath(item)}
                              onClick={() => dispatch(closeDrawer())}
                              className="font-semibold text-gray-800 text-xs line-clamp-2 hover:text-[#005274] transition-colors leading-snug"
                            >
                              {item.name}
                            </Link>
                            <button
                              onClick={() => dispatch(removeFromCart(itemId))}
                              className="text-gray-400 hover:text-red-500 transition-colors p-1 shrink-0"
                              title="Remove item"
                            >
                              <FiTrash2 className="text-xs" />
                            </button>
                          </div>
                          {item.category && (
                            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider mt-0.5">
                              {item.category}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between mt-2">
                          {/* Stepper */}
                          <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden bg-white">
                            <button
                              onClick={() => dispatch(updateQuantity({ id: itemId, quantity: item.quantity - 1 }))}
                              className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-gray-100 text-xs"
                            >
                              <FiMinus />
                            </button>
                            <span className="w-7 text-center text-xs font-bold text-gray-800">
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
                              className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-gray-100 text-xs"
                            >
                              <FiPlus />
                            </button>
                          </div>

                          {/* Price */}
                          <div className="text-right">
                            <span className="font-bold text-gray-900 text-xs sm:text-sm">
                              ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* ── Footer ── */}
            {items.length > 0 && (
              <div className="p-5 border-t border-gray-100 bg-gray-50/50 space-y-3 shrink-0">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600 font-semibold">Subtotal</span>
                  <span className="font-display font-black text-lg text-[#005274]">
                    ₹{subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-[10px] text-gray-400">
                  Taxes and shipping calculated during checkout.
                </p>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={() => {
                      dispatch(closeDrawer());
                      navigate('/cart');
                    }}
                    className="w-full py-3 px-4 border-2 border-[#005274] text-[#005274] hover:bg-sky-50 rounded-xl text-xs font-bold transition-all text-center"
                  >
                    View Cart
                  </button>

                  <button
                    onClick={handleCheckoutClick}
                    className="w-full py-3 px-4 bg-[#005274] hover:bg-[#00415c] text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-md"
                  >
                    Checkout <FiArrowRight />
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
