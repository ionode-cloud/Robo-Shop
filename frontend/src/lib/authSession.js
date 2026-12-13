import api from './api';
import store from '../store';
import { setCart, clearCart } from '../store/cartSlice';
import { setWishlist, clearWishlist } from '../store/wishlistSlice';

/**
 * Normalises an item object to ensure consistent string `id` and `_id`
 */
function normaliseItem(item) {
  const id = String(item._id || item.id || '');
  return { ...item, id, _id: id };
}

/**
 * Called when a user logs in (or registers/Google logins).
 * Merges any guest cart & wishlist items with the registered user's saved items,
 * persists the merged lists under `robo_user_cart_${userId}` and `robo_user_wishlist_${userId}`,
 * and updates Redux state.
 */
export function handleUserLoginSession(userData) {
  if (!userData) return;
  const userId = String(userData._id || userData.id || '');
  if (!userId) return;

  const userCartKey = `robo_user_cart_${userId}`;
  const userWishlistKey = `robo_user_wishlist_${userId}`;

  // Current active store state (may contain guest items)
  const currentState = store.getState();
  const activeCart = currentState.cart?.items || [];
  const activeWishlist = currentState.wishlist?.items || [];

  // Saved items for this user in localStorage
  let savedUserCart = [];
  let savedUserWishlist = [];

  try {
    const rawC = localStorage.getItem(userCartKey);
    if (rawC) savedUserCart = JSON.parse(rawC);
  } catch (error) {
    console.warn('Failed to parse user cart from localStorage:', error);
  }

  try {
    const rawW = localStorage.getItem(userWishlistKey);
    if (rawW) savedUserWishlist = JSON.parse(rawW);
  } catch (error) {
    console.warn('Failed to parse user wishlist from localStorage:', error);
  }

  // 1. Merge Guest Cart into User Cart
  const cartMap = new Map();
  savedUserCart.forEach(rawItem => {
    const item = normaliseItem(rawItem);
    cartMap.set(item.id, item);
  });
  activeCart.forEach(rawItem => {
    const item = normaliseItem(rawItem);
    const existing = cartMap.get(item.id);
    if (existing) {
      const maxStock = existing.stockQty !== undefined ? Number(existing.stockQty) : 9999;
      existing.quantity = Math.min(maxStock, (existing.quantity || 1) + (item.quantity || 1));
    } else {
      cartMap.set(item.id, item);
    }
  });
  const finalCart = Array.from(cartMap.values());

  // 2. Merge Guest Wishlist into User Wishlist
  const wishlistMap = new Map();
  savedUserWishlist.forEach(rawItem => {
    const item = normaliseItem(rawItem);
    wishlistMap.set(item.id, item);
  });
  activeWishlist.forEach(rawItem => {
    const item = normaliseItem(rawItem);
    wishlistMap.set(item.id, item);
  });
  const finalWishlist = Array.from(wishlistMap.values());

  // Save merged state under registered user key
  try {
    localStorage.setItem(userCartKey, JSON.stringify(finalCart));
    localStorage.setItem(userWishlistKey, JSON.stringify(finalWishlist));
  } catch (error) {
    console.warn('Failed to save merged cart/wishlist to localStorage:', error);
  }

  // Dispatch to Redux store
  store.dispatch(setCart(finalCart));
  store.dispatch(setWishlist(finalWishlist));
}

/**
 * Called when a user logs out.
 * Saves the current user's active cart/wishlist to their user storage key,
 * then clears Redux cart & wishlist for the guest view.
 */
export function handleUserLogoutSession() {
  try {
    const profileStr = localStorage.getItem('user_profile');
    if (profileStr) {
      const user = JSON.parse(profileStr);
      const userId = String(user._id || user.id || '');
      if (userId) {
        const currentState = store.getState();
        const activeCart = currentState.cart?.items || [];
        const activeWishlist = currentState.wishlist?.items || [];
        localStorage.setItem(`robo_user_cart_${userId}`, JSON.stringify(activeCart));
        localStorage.setItem(`robo_user_wishlist_${userId}`, JSON.stringify(activeWishlist));
      }
    }
  } catch (error) {
    console.warn('Failed to persist cart on logout:', error);
  }

  // Clear session keys (remove any legacy tokens; backend revokes HttpOnly cookies & tokenVersion)
  api.post('/auth/logout', { scope: 'user' }).catch(() => {});
  localStorage.removeItem('user_token');
  localStorage.removeItem('user_profile');
  localStorage.removeItem('robo_cart_state');
  localStorage.removeItem('robo_wishlist_state');

  // Reset Redux state to empty for guest
  store.dispatch(clearCart());
  store.dispatch(clearWishlist());
}

/**
 * Called on initial App load if user session token exists.
 * Restores the user's saved cart & wishlist into Redux state.
 */
export function loadUserSessionOnAppInit() {
  try {
    // Clean up any legacy raw tokens from localStorage
    localStorage.removeItem('user_token');
    localStorage.removeItem('admin_token');
    const profileStr = localStorage.getItem('user_profile');
    if (profileStr) {
      const user = JSON.parse(profileStr);
      const userId = String(user._id || user.id || '');
      if (userId) {
        const userCartKey = `robo_user_cart_${userId}`;
        const userWishlistKey = `robo_user_wishlist_${userId}`;
        const rawC = localStorage.getItem(userCartKey);
        const rawW = localStorage.getItem(userWishlistKey);
        if (rawC) {
          store.dispatch(setCart(JSON.parse(rawC)));
        }
        if (rawW) {
          store.dispatch(setWishlist(JSON.parse(rawW)));
        }
      }
    }
  } catch (error) {
    console.warn('Failed to load user session on app init:', error);
  }
}
