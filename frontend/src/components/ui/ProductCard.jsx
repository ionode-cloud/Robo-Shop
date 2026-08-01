import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { FiShoppingCart, FiHeart, FiEye, FiStar } from 'react-icons/fi';
import { addToCart } from '../../store/cartSlice';
import { toggleWishlist, selectIsWishlisted } from '../../store/wishlistSlice';
import { getMediaUrl } from '../../lib/api';

/* ─── Star mini row ───────────────────────────────────────── */
function MiniStars({ rating, reviews }) {
  return (
    <div className="flex items-center gap-1">
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map(s => (
          <FiStar
            key={s}
            className={`text-[10px] ${s <= Math.floor(rating) ? 'text-amber-400 fill-amber-400' : 'text-gray-300'}`}
          />
        ))}
      </div>
      {reviews !== undefined && (
        <span className="text-[10px] text-gray-400">({reviews})</span>
      )}
    </div>
  );
}

/* ─── Badge color map ─────────────────────────────────────── */
const BADGE_COLORS = {
  red: 'bg-red-500 text-white',
  blue: 'bg-blue-600 text-white',
  green: 'bg-emerald-500 text-white',
};

export default function ProductCard({ product }) {
  const dispatch = useDispatch();
  const isWishlisted = useSelector(selectIsWishlisted(product._id || product.id));
  const [addedToCart, setAddedToCart] = useState(false);

  const cartItems = useSelector(state => state.cart.items);

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const token = localStorage.getItem('user_token');
    if (!token) {
      window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'error', message: 'Please login first to add items to your cart.' } }));
      window.dispatchEvent(new CustomEvent('openAuthModal', { detail: { tab: 'login' } }));
      return;
    }

    const prodId = String(product._id || product.id);
    const existingInCart = cartItems.find(i => i.id === prodId);
    const currentQty = existingInCart ? existingInCart.quantity : 0;
    const maxStock = product.stockQty !== undefined ? Number(product.stockQty) : 100;

    if (product.stock === 'Out of Stock' || maxStock <= 0) {
      window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'error', message: `Out of Stock: Product '${product.name}' is out of stock.` } }));
      return;
    }

    if (currentQty + 1 > 10) {
      window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'error', message: 'Maximum 10 units can be purchased per product.' } }));
      return;
    }

    if (currentQty + 1 > maxStock) {
      window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'error', message: `Only ${maxStock} items are available in stock.` } }));
      return;
    }

    dispatch(addToCart(product));
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 1500);
  };

  const handleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const token = localStorage.getItem('user_token');
    if (!token) {
      window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'error', message: 'Please login first to manage your wishlist.' } }));
      window.dispatchEvent(new CustomEvent('openAuthModal', { detail: { tab: 'login' } }));
      return;
    }
    dispatch(toggleWishlist(product));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.3 }}
      className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden group hover:shadow-xl hover:border-primary-100 transition-all duration-300 relative flex flex-col"
    >
      {/* ── Image Zone ────────────────────────────────────── */}
      <div
        className="relative block bg-transparent overflow-hidden"
        style={{ height: 200 }}
      >
        <Link
          to={`/products/${product._id || product.id}`}
          className="block w-full h-full"
        >
          {/* Product image */}
          <img
            src={getMediaUrl(product.image)}
            alt={product.name}
            className="w-full h-full object-contain p-5 transition-transform duration-500 group-hover:scale-110 drop-shadow-sm"
          />
        </Link>

        {/* Badges */}
        {product.badge && (
          <span className={`absolute top-2.5 left-2.5 text-[10px] font-bold px-2 py-0.5 rounded-full z-10 ${BADGE_COLORS[product.badgeColor] || BADGE_COLORS.blue}`}>
            {product.badge}
          </span>
        )}
        {product.discount && (
          <span className="absolute top-2.5 right-2.5 bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full z-10">
            -{product.discount}%
          </span>
        )}

        {/* Hover action strip */}
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 py-3 bg-gradient-to-t from-black/30 to-transparent translate-y-full group-hover:translate-y-0 transition-transform duration-300">
          <button
            onClick={handleWishlist}
            title="Wishlist"
            className={`w-9 h-9 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 ${
              isWishlisted ? 'bg-red-500 text-white' : 'bg-white text-gray-700 hover:bg-red-500 hover:text-white'
            }`}
          >
            <FiHeart className={`text-sm ${isWishlisted ? 'fill-white' : ''}`} />
          </button>
          <Link
            to={`/products/${product._id || product.id}`}
            title="Quick View"
            onClick={e => e.stopPropagation()}
            className="w-9 h-9 bg-white rounded-full flex items-center justify-center shadow-lg text-gray-700 hover:bg-primary-600 hover:text-white transition-all duration-200"
          >
            <FiEye className="text-sm" />
          </Link>
        </div>
      </div>

      {/* ── Info Zone ─────────────────────────────────────── */}
      <div className="p-4 flex flex-col flex-1">
        {/* Category */}
        <p className="text-[10px] text-primary-500 font-bold uppercase tracking-wider mb-1">
          {product.category}
        </p>

        {/* Name — clickable to detail */}
        <Link to={`/products/${product._id || product.id}`}>
          <h3 className="font-semibold text-gray-800 text-sm mb-1.5 line-clamp-2 leading-snug group-hover:text-primary-600 transition-colors min-h-[2.5rem]">
            {product.name}
          </h3>
        </Link>

        {/* Stars */}
        <div className="mb-2">
          <MiniStars rating={product.rating} reviews={product.reviews} />
        </div>

        {/* Price */}
        <div className="flex items-center gap-2 mt-auto mb-3">
          <span className="font-display font-black text-primary-600 text-lg">
            ₹{product.price.toLocaleString('en-IN')}
          </span>
          {product.oldPrice && (
            <span className="text-gray-400 text-xs line-through">
              ₹{product.oldPrice.toLocaleString('en-IN')}
            </span>
          )}
        </div>

        {/* Add to Cart */}
        <button
          onClick={handleAddToCart}
          disabled={product.stock === 'Out of Stock' || (product.stockQty !== undefined && product.stockQty <= 0)}
          className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed ${
            addedToCart
              ? 'bg-green-500 text-white scale-95'
              : 'bg-primary-600 hover:bg-primary-700 text-white hover:shadow-md'
          }`}
        >
          <FiShoppingCart className={`text-sm ${addedToCart ? 'animate-bounce' : ''}`} />
          {product.stock === 'Out of Stock' || (product.stockQty !== undefined && product.stockQty <= 0) ? 'Out of Stock' : addedToCart ? 'Added!' : 'Add to Cart'}
        </button>
      </div>
    </motion.div>
  );
}
