import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FiHeart, FiTrash2, FiShoppingCart, FiShoppingBag, FiArrowRight } from 'react-icons/fi';
import { selectWishlistItems, removeFromWishlist, clearWishlist } from '../store/wishlistSlice';
import { addToCart } from '../store/cartSlice';
import { getMediaUrl } from '../lib/api';
import { getProductPath } from '../utils/productUrl';

export default function Wishlist() {
  const dispatch = useDispatch();
  const items = useSelector(selectWishlistItems);

  /* ── EMPTY STATE ── */
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4">
        <div className="bg-white rounded-3xl shadow-xs border border-gray-100 p-8 sm:p-12 text-center max-w-md w-full">
          <div className="w-20 h-20 mx-auto mb-5 flex items-center justify-center rounded-full bg-red-50 text-red-500">
            <FiHeart className="text-4xl" />
          </div>
          <h2 className="font-display font-black text-2xl text-gray-900 mb-2">No Wishlist Items Yet</h2>
          <p className="text-xs text-gray-400 mb-6 max-w-xs mx-auto">
            Save items you like to your wishlist. Review them anytime and easily move them to your cart.
          </p>
          <Link
            to="/products"
            className="btn-primary text-xs font-bold px-8 py-3 rounded-xl inline-block"
          >
            Explore Catalog
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/60 py-6">
      <div className="container-custom">
        {/* Header */}
        <div className="bg-white rounded-3xl shadow-xs border border-gray-100 p-6 mb-6 flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display font-black text-2xl text-gray-900 flex items-center gap-2">
              My Wishlist
              <span className="text-xs font-bold text-gray-400 bg-gray-100 px-3 py-1 rounded-full">
                {items.length} {items.length === 1 ? 'item' : 'items'}
              </span>
            </h1>
            <p className="text-xs text-gray-400 mt-1">Saved components ready for your next project</p>
          </div>

          <button
            onClick={() => dispatch(clearWishlist())}
            className="text-xs font-bold text-red-500 hover:text-red-700 hover:bg-red-50 px-4 py-2 rounded-xl transition border border-red-100 flex items-center gap-1.5"
          >
            <FiTrash2 /> Clear Wishlist
          </button>
        </div>

        {/* Wishlist Items List */}
        <div className="bg-white rounded-3xl shadow-xs border border-gray-100 overflow-hidden divide-y divide-gray-100">
          <AnimatePresence>
            {items.map((product) => {
              const productId = product._id || product.id;
              const maxStock = product.stockQty !== undefined ? Number(product.stockQty) : (product.stock === 'Out of Stock' ? 0 : 100);
              const isOutOfStock = product.stock === 'Out of Stock' || maxStock <= 0;

              return (
                <motion.div
                  key={productId}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-gray-50/50 transition"
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <Link to={getProductPath(product)} className="w-20 h-20 bg-gray-50 rounded-2xl border border-gray-100 p-1 shrink-0 flex items-center justify-center">
                      <img src={getMediaUrl(product.image) || '/favicon.svg'} alt={product.name} onError={(e) => { e.target.src = '/favicon.svg'; }} className="w-full h-full object-contain" />
                    </Link>

                    <div className="min-w-0 flex-1">
                      {product.category && (
                        <span className="text-[10px] font-extrabold text-primary-600 uppercase tracking-wider block mb-0.5">
                          {product.category}
                        </span>
                      )}
                      <Link to={getProductPath(product)}>
                        <h3 className="font-semibold text-gray-900 text-sm hover:text-primary-600 transition truncate">
                          {product.name}
                        </h3>
                      </Link>

                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="font-black text-gray-900 text-base">
                          ₹{Number(product.price).toLocaleString('en-IN')}
                        </span>
                        {product.oldPrice && product.oldPrice > product.price && (
                          <span className="text-gray-400 text-xs line-through">
                            ₹{Number(product.oldPrice).toLocaleString('en-IN')}
                          </span>
                        )}
                        <span className={`text-[11px] font-bold ${isOutOfStock ? 'text-rose-500' : 'text-emerald-600'}`}>
                          {isOutOfStock ? '• Out of Stock' : '• In Stock'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <button
                      onClick={() => {
                        if (!isOutOfStock) {
                          dispatch(addToCart(product));
                          dispatch(removeFromWishlist(productId));
                          window.dispatchEvent(new CustomEvent('showToast', {
                            detail: { type: 'success', message: 'Moved item to cart.' }
                          }));
                        }
                      }}
                      disabled={isOutOfStock}
                      className="btn-primary text-xs py-2.5 px-4 rounded-xl font-bold flex items-center justify-center gap-1.5 flex-1 sm:flex-initial disabled:opacity-50"
                    >
                      <FiShoppingCart /> Move to Cart
                    </button>

                    <button
                      onClick={() => dispatch(removeFromWishlist(productId))}
                      className="p-2.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition border border-gray-200"
                      title="Remove"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
