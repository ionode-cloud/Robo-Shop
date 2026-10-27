import { configureStore } from '@reduxjs/toolkit';
import cartReducer from './cartSlice';
import wishlistReducer from './wishlistSlice';

/* ─── localStorage helpers ─────────────────── */
const CART_KEY     = 'robo_cart_state';
const WISHLIST_KEY = 'robo_wishlist_state';

function loadState(key) {
  try {
    const serialised = localStorage.getItem(key);
    return serialised ? JSON.parse(serialised) : undefined;
  } catch {
    return undefined;
  }
}

function saveState(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // silently ignore write errors (private-browsing quota etc.)
  }
}

/* ─── Pre-load persisted state ──────────────── */
const preloadedState = {
  cart:     loadState(CART_KEY),
  wishlist: loadState(WISHLIST_KEY),
};

// Remove undefined slices so Redux uses its own initialState
if (!preloadedState.cart)     delete preloadedState.cart;
if (!preloadedState.wishlist) delete preloadedState.wishlist;

/* ─── Configure store ───────────────────────── */
export const store = configureStore({
  reducer: {
    cart:     cartReducer,
    wishlist: wishlistReducer,
  },
  preloadedState,
});

/* ─── Subscribe to persist on every change ─── */
store.subscribe(() => {
  const state = store.getState();
  saveState(CART_KEY,     state.cart);
  saveState(WISHLIST_KEY, state.wishlist);

  // If user is logged in, also sync live store to user account key
  try {
    const profileStr = localStorage.getItem('user_profile');
    if (profileStr) {
      const user = JSON.parse(profileStr);
      const userId = String(user._id || user.id || '');
      if (userId) {
        saveState(`robo_user_cart_${userId}`, state.cart.items || []);
        saveState(`robo_user_wishlist_${userId}`, state.wishlist.items || []);
      }
    }
  } catch (error) {
    console.warn('Failed to sync user state:', error);
  }
});

export default store;
