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
});

export default store;
