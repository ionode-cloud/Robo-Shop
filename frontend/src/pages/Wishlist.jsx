import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FiHeart, FiTrash2, FiShoppingCart, FiShoppingBag } from 'react-icons/fi';
import { selectWishlistItems, removeFromWishlist } from '../store/wishlistSlice';
import { addToCart } from '../store/cartSlice';
import { getMediaUrl } from '../lib/api';

export default function Wishlist() {
  const dispatch = useDispatch();
  const items = useSelector(selectWishlistItems);

  /* ── EMPTY STATE ── */
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-[#f1f3f6] flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-sm px-12 py-16 text-center max-w-sm w-full mx-4">
          <div className="w-24 h-24 mx-auto mb-6 flex items-center justify-center rounded-full bg-blue-50">
            <FiHeart className="text-5xl text-blue-500" strokeWidth={1.5} />
          </div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Your Wishlist is Empty!</h2>
          <p className="text-sm text-gray-500 mb-6">
            Add items that you like to your wishlist. Review them anytime and easily move them to the bag.
          </p>
          <Link
            to="/products"
            className="inline-block bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm px-10 py-3 rounded-lg transition-colors duration-200"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  /* ── MAIN WISHLIST ── */
  return (
    <div className="min-h-screen bg-[#f1f3f6] py-5">
      <div className="max-w-5xl mx-auto px-3 sm:px-4">

        {/* Page Header */}
        <div className="bg-white rounded-lg shadow-sm px-6 py-4 mb-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-800">
              My Wishlist
              <span className="ml-2 text-sm font-normal text-gray-500">
                ({items.length} {items.length === 1 ? 'item' : 'items'})
              </span>
            </h1>
          </div>
          <div className="flex items-center gap-1.5 text-blue-600 text-sm font-medium">
            <FiHeart className="text-red-500" fill="#ef4444" />
            <span className="text-gray-500 text-xs">Saved for later</span>
          </div>
        </div>

        {/* Wishlist Items */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <AnimatePresence initial={false}>
            {items.map((product, index) => {
              const discount = product.discount || (
                product.oldPrice
                  ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
                  : null
              );
              const savings = product.oldPrice ? product.oldPrice - product.price : null;

              return (
                <motion.div
                  key={product.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  {/* Divider between items */}
                  {index > 0 && <div className="border-t border-gray-100 mx-6" />}

                  <div className="flex flex-col sm:flex-row items-start gap-0 px-6 py-6 hover:bg-gray-50/60 transition-colors duration-150 group">

                    {/* Product Image */}
                    <Link
                      to={`/products/${product.id}`}
                      className="relative shrink-0 w-full sm:w-36 h-36 rounded-lg overflow-hidden flex items-center justify-center bg-gray-50 border border-gray-100 mr-0 sm:mr-6 mb-4 sm:mb-0"
                    >
                      <img
                        src={getMediaUrl(product.image)}
                        alt={product.name}
                        className="w-full h-full object-contain p-3 group-hover:scale-105 transition-transform duration-400"
                      />
                      {discount && (
                        <span className="absolute top-1.5 left-1.5 bg-[#388E3C] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-lg leading-tight">
                          {discount}% off
                        </span>
                      )}
                    </Link>

                    {/* Product Details */}
                    <div className="flex-1 min-w-0 flex flex-col sm:flex-row gap-4 w-full items-start sm:items-center">

                      {/* Left: Name + Price + Actions */}
                      <div className="flex-1 min-w-0">
                        {/* Category */}
                        {product.category && (
                          <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wide mb-0.5">
                            {product.category}
                          </p>
                        )}

                        {/* Product Name */}
                        <Link to={`/products/${product.id}`}>
                          <h2 className="text-sm font-medium text-gray-800 mb-1 hover:text-blue-600 transition-colors leading-snug line-clamp-2">
                            {product.name}
                          </h2>
                        </Link>

                        {/* Rating mock badge */}
                        <div className="flex items-center gap-1.5 mb-3">
                          <span className="inline-flex items-center gap-0.5 bg-[#388E3C] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-lg">
                            ★ 4.2
                          </span>
                          <span className="text-[11px] text-gray-400">(1,024 ratings)</span>
                        </div>

                        {/* Price Block */}
                        <div className="flex flex-wrap items-baseline gap-2 mb-1">
                          <span className="text-xl font-bold text-gray-900">
                            ₹{Number(product.price).toLocaleString('en-IN')}
                          </span>
                          {product.oldPrice && (
                            <span className="text-sm text-gray-400 line-through">
                              ₹{Number(product.oldPrice).toLocaleString('en-IN')}
                            </span>
                          )}
                          {discount && (
                            <span className="text-sm font-semibold text-[#388E3C]">
                              {discount}% off
                            </span>
                          )}
                        </div>

                        {savings && (
                          <p className="text-xs text-gray-500 mb-4">
                            You save:{' '}
                            <span className="text-[#388E3C] font-semibold">
                              ₹{savings.toLocaleString('en-IN')}
                            </span>
                          </p>
                        )}

                        {/* Free Delivery badge */}
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-[11px] text-gray-500 font-medium border border-gray-200 rounded-lg px-2 py-0.5">
                            <span className="text-primary-600 font-bold">FREE</span> Delivery
                          </span>
                        </div>
                      </div>

                      {/* Right: Actions Buttons (Move to Cart & Remove) */}
                      <div className="flex flex-row sm:flex-col gap-2.5 w-full sm:w-auto shrink-0 sm:items-end">
                        <button
                          onClick={() => {
                            dispatch(addToCart(product));
                            dispatch(removeFromWishlist(product.id));
                          }}
                          className="flex-1 sm:flex-initial flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold px-5 py-2.5 rounded-lg transition-colors duration-200 shadow-sm uppercase tracking-wide whitespace-nowrap"
                        >
                          <FiShoppingCart className="text-sm" />
                          Move to Cart
                        </button>
                        <button
                          onClick={() => dispatch(removeFromWishlist(product.id))}
                          className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-red-500 px-4 py-2.5 border border-gray-200 hover:border-red-200 rounded-lg transition-all duration-200 uppercase tracking-wide whitespace-nowrap bg-white"
                        >
                          <FiTrash2 className="text-sm" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* Bottom: Continue Shopping */}
          <div className="border-t border-gray-100 px-6 py-4 flex items-center justify-between bg-gray-50/40">
            <Link
              to="/products"
              className="flex items-center gap-2 text-sm font-semibold text-primary-600 hover:underline transition"
            >
              <FiShoppingBag className="text-base" />
              Continue Shopping
            </Link>
            <p className="text-xs text-gray-400">
              {items.length} item{items.length > 1 ? 's' : ''} in wishlist
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}

