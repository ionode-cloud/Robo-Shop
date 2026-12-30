import { createSlice } from '@reduxjs/toolkit';

/* Normalise product → always give it a string `id` regardless of whether
   it comes from MongoDB (_id) or was already shaped with `id`, plus a
   unique `cartKey` per selected Side / Sub-Variant / Pack combination. */
export function getCartItemKey(product) {
  const id = String(product?._id || product?.id || '');
  const side = String(product?.side || '').trim();
  const subVariant = String(product?.subVariant || '').trim();
  const pack = String(product?.pack || '').trim();
  if (!side && !subVariant && !pack) return id;
  return `${id}::${side}::${subVariant}::${pack}`;
}

function normalise(product) {
  const id = String(product._id || product.id || '');
  const cartKey = getCartItemKey({ ...product, id });
  return { ...product, id, _id: id, cartKey };
}

const cartSlice = createSlice({
  name: 'cart',
  initialState: {
    items: [],
    coupon: null,
    couponType: 'percentage', // 'percentage' or 'fixed'
    couponValue: 0,
    isDrawerOpen: false,
  },
  reducers: {
    addToCart: (state, action) => {
      const product = normalise(action.payload);
      const addQty = Number(action.payload.quantity) || 1;
      const maxStock = product.stockQty !== undefined ? Number(product.stockQty) : 9999;

      const existing = state.items.find(
        item => (item.cartKey || getCartItemKey(item)) === product.cartKey
      );
      if (existing) {
        existing.cartKey = product.cartKey;
        existing.quantity = Math.min(maxStock, existing.quantity + addQty);
        existing.stockQty = maxStock;
      } else {
        state.items.push({ ...product, quantity: Math.min(maxStock, addQty), stockQty: maxStock });
      }
    },

    removeFromCart: (state, action) => {
      const targetKey = String(action.payload || '');
      state.items = state.items.filter(
        item => (item.cartKey || getCartItemKey(item)) !== targetKey && item.id !== targetKey
      );
    },

    updateQuantity: (state, action) => {
      const targetKey = String(action.payload.cartKey || action.payload.id || '');
      const { quantity } = action.payload;
      const item = state.items.find(
        i => (i.cartKey || getCartItemKey(i)) === targetKey || i.id === targetKey
      );
      if (item) {
        const lineKey = item.cartKey || getCartItemKey(item);
        if (quantity <= 0) {
          state.items = state.items.filter(i => (i.cartKey || getCartItemKey(i)) !== lineKey);
        } else {
          const maxStock = item.stockQty !== undefined ? Number(item.stockQty) : 9999;
          item.quantity = Math.min(maxStock, quantity);
        }
      }
    },

    mergeCart: (state, action) => {
      const newItems = action.payload || [];
      newItems.forEach(rawProd => {
        const product = normalise(rawProd);
        const addQty = Number(rawProd.quantity) || 1;
        const maxStock = product.stockQty !== undefined ? Number(product.stockQty) : 9999;

        const existing = state.items.find(
          item => (item.cartKey || getCartItemKey(item)) === product.cartKey
        );
        if (existing) {
          existing.cartKey = product.cartKey;
          existing.quantity = Math.min(maxStock, existing.quantity + addQty);
          existing.stockQty = maxStock;
        } else {
          state.items.push({ ...product, quantity: Math.min(maxStock, addQty), stockQty: maxStock });
        }
      });
    },

    applyCoupon: (state, action) => {
      if (action.payload && typeof action.payload === 'object') {
        state.coupon = action.payload.code.toUpperCase();
        state.couponType = action.payload.type || 'percentage';
        state.couponValue = action.payload.value || 0;
      } else if (typeof action.payload === 'string') {
        const validCoupons = {
          'ROBO10': { type: 'percentage', value: 10 },
          'SAVE20': { type: 'percentage', value: 20 },
          'IOT15': { type: 'percentage', value: 15 },
        };
        const c = validCoupons[action.payload.toUpperCase()];
        if (c) {
          state.coupon = action.payload.toUpperCase();
          state.couponType = c.type;
          state.couponValue = c.value;
        }
      }
    },

    removeCoupon: (state) => {
      state.coupon = null;
      state.couponType = 'percentage';
      state.couponValue = 0;
    },

    setCart: (state, action) => {
      state.items = action.payload || [];
    },

    clearCart: (state) => {
      state.items = [];
      state.coupon = null;
      state.couponType = 'percentage';
      state.couponValue = 0;
    },

    openDrawer: (state) => {
      state.isDrawerOpen = true;
    },

    closeDrawer: (state) => {
      state.isDrawerOpen = false;
    },

    toggleDrawer: (state) => {
      state.isDrawerOpen = !state.isDrawerOpen;
    },
  },
});

export const {
  addToCart, removeFromCart, updateQuantity, mergeCart, setCart,
  applyCoupon, removeCoupon, clearCart,
  openDrawer, closeDrawer, toggleDrawer
} = cartSlice.actions;

export const selectCartItems = state => state.cart.items;
export const selectCartCount = state => state.cart.items.reduce((sum, i) => sum + i.quantity, 0);
export const selectCartSubtotal = state => state.cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
export const selectIsCartDrawerOpen = state => state.cart.isDrawerOpen;

export const selectCartDiscount = state => {
  const { couponType, couponValue, items } = state.cart;
  if (!couponType || !couponValue) return 0;
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  if (couponType === 'percentage') {
    return Math.round(subtotal * couponValue / 100);
  }
  return Math.min(couponValue, subtotal);
};

export const selectCoupon = state => state.cart.coupon;

export default cartSlice.reducer;
