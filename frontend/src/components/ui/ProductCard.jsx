import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { FiHeart, FiShoppingCart } from 'react-icons/fi';
import { addToCart } from '../../store/cartSlice';
import { toggleWishlist, selectIsWishlisted } from '../../store/wishlistSlice';
import { getMediaUrl } from '../../lib/api';

export default function ProductCard({ product }) {
  const dispatch = useDispatch();
  const prodId = String(product._id || product.id);
  const isWishlisted = useSelector(selectIsWishlisted(prodId));
  const cartItems = useSelector(state => state.cart.items);
  const [addedToCart, setAddedToCart] = useState(false);

  const maxStock = product.stockQty !== undefined ? Number(product.stockQty) : (product.stock === 'Out of Stock' ? 0 : 9999);
  const isOutOfStock = product.stock === 'Out of Stock' || maxStock <= 0;

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const existingInCart = cartItems.find(i => i.id === prodId);
    const currentQty = existingInCart ? existingInCart.quantity : 0;

    if (isOutOfStock) {
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { type: 'error', message: `Out of Stock: '${product.name}' is unavailable.` }
      }));
      return;
    }

    if (currentQty + 1 > maxStock) {
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { type: 'error', message: `Only ${maxStock} items available in stock.` }
      }));
      return;
    }

    dispatch(addToCart(product));
    setAddedToCart(true);

    window.dispatchEvent(new CustomEvent('showToast', {
      detail: { type: 'success', message: 'Product added to cart successfully.' }
    }));

    setTimeout(() => setAddedToCart(false), 1800);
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

  const formattedPrice = Number(product.price).toLocaleString('en-IN');
  const formattedOldPrice = product.oldPrice ? Number(product.oldPrice).toLocaleString('en-IN') : null;
  const sku = product.sku || (product._id ? `R${product._id.slice(-6).toUpperCase()}` : 'R267982');

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2 }}
      className="bg-white p-4 sm:p-5 flex flex-col justify-between h-full border-r border-b border-gray-200 relative group hover:shadow-md transition-all duration-300"
    >
      <div>
        {/* ── TOP LINE: Category Name + Wishlist Heart Icon ── */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-bold text-gray-800 truncate max-w-[80%]">
            {product.category || product.subcategory || 'IoT Project'}
          </span>
          <button
            onClick={handleWishlist}
            title="Wishlist"
            aria-label="Wishlist"
            className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all duration-200 shrink-0 ${
              isWishlisted
                ? 'bg-rose-50 border-rose-200 text-rose-500 shadow-2xs'
                : 'bg-gray-100/80 border-gray-200 text-gray-700 hover:bg-gray-200 shadow-2xs'
            }`}
          >
            <FiHeart className={`text-sm ${isWishlisted ? 'fill-rose-500' : ''}`} />
          </button>
        </div>

        {/* ── PRODUCT IMAGE FRAME ── */}
        <div className="relative w-full aspect-square flex items-center justify-center p-2 mb-3 overflow-hidden bg-white">
          <Link to={`/products/${prodId}`} className="w-full h-full flex items-center justify-center">
            <img
              src={getMediaUrl(product.image)}
              alt={product.name}
              loading="lazy"
              className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
              onError={(e) => { e.target.src = '/favicon.svg'; }}
            />
          </Link>

          {/* Out of Stock Diagonal Ribbon Tag */}
          {isOutOfStock && (
            <div className="absolute top-4 right-[-35px] bg-rose-500 text-white font-extrabold text-[9px] uppercase tracking-wider py-1 w-32 text-center rotate-45 shadow-sm z-10">
              Out of Stock
            </div>
          )}
        </div>

        {/* ── PRODUCT TITLE ── */}
        <Link to={`/products/${prodId}`}>
          <h3 className="font-bold text-gray-900 text-xs sm:text-sm line-clamp-2 leading-snug hover:text-purple-700 transition-colors mb-1 min-h-[2.4rem]">
            {product.name}
          </h3>
        </Link>

        {/* ── PRICE LINE ── */}
        <div className="flex items-baseline gap-1.5 flex-wrap mb-4">
          <span className="font-extrabold text-blue-600 text-base sm:text-lg">
            ₹{formattedPrice}.00
          </span>
          <span className="text-[10px] text-gray-400 font-normal">
            (Incl. GST)
          </span>
          {formattedOldPrice && product.oldPrice > product.price && (
            <span className="text-gray-400 text-xs line-through ml-1">
              ₹{formattedOldPrice}.00
            </span>
          )}
        </div>
      </div>

      {/* ── ADD TO CART BUTTON (Blue Outline Pill/Rounded) ── */}
      <button
        onClick={handleAddToCart}
        disabled={isOutOfStock}
        className={`w-full py-2.5 px-4 rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs ${
          addedToCart
            ? 'bg-emerald-600 border-emerald-600 text-white'
            : isOutOfStock
            ? 'bg-gray-100 border-gray-200 text-gray-400'
            : 'border-blue-600 text-blue-600 hover:bg-blue-600 hover:text-white bg-white'
        }`}
      >
        {addedToCart ? (
          'Added to Cart ✓'
        ) : isOutOfStock ? (
          'Out of Stock'
        ) : (
          <>
            Add to Cart <FiShoppingCart className="text-xs" />
          </>
        )}
      </button>
    </motion.div>
  );
}
