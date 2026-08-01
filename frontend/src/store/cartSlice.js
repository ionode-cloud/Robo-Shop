import { createSlice } from '@reduxjs/toolkit';

/* Normalise product → always give it a string `id` regardless of whether
   it comes from MongoDB (_id) or was already shaped with `id`. */
function normalise(product) {
  const id = String(product._id || product.id || '');
  return { ...product, id, _id: id };
}

const cartSlice = createSlice({
  name: 'cart',
  initialState: {
    items: [],
    coupon: null,
    couponType: 'percentage', // 'percentage' or 'fixed'
    couponValue: 0,
  },
  reducers: {
    addToCart: (state, action) => {
      const product = normalise(action.payload);
      const addQty = Number(action.payload.quantity) || 1;
      const maxStock = product.stockQty !== undefined ? Number(product.stockQty) : 100;
      const allowedMax = Math.min(10, maxStock);

      const existing = state.items.find(item => item.id === product.id);
      if (existing) {
        const newQty = existing.quantity + addQty;
        existing.quantity = Math.min(allowedMax, newQty);
        existing.stockQty = maxStock;
      } else {
        state.items.push({ ...product, quantity: Math.min(allowedMax, addQty), stockQty: maxStock });
      }
    },
    removeFromCart: (state, action) => {
      const id = String(action.payload);
      state.items = state.items.filter(item => item.id !== id);
    },
    updateQuantity: (state, action) => {
      const id = String(action.payload.id);
      const { quantity } = action.payload;
      const item = state.items.find(i => i.id === id);
      if (item) {
        if (quantity <= 0) {
          state.items = state.items.filter(i => i.id !== id);
        } else {
          const maxStock = item.stockQty !== undefined ? Number(item.stockQty) : 100;
          const allowedMax = Math.min(10, maxStock);
          item.quantity = Math.min(allowedMax, quantity);
        }
      }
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
    clearCart: (state) => {
      state.items = [];
      state.coupon = null;
      state.couponType = 'percentage';
      state.couponValue = 0;
    },
  },
});

export const { addToCart, removeFromCart, updateQuantity, applyCoupon, removeCoupon, clearCart } = cartSlice.actions;

export const selectCartItems = state => state.cart.items;
export const selectCartCount = state => state.cart.items.reduce((sum, i) => sum + i.quantity, 0);
export const selectCartSubtotal = state => state.cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);

export const selectCartDiscount = state => {
  const { couponType, couponValue, items } = state.cart;
  if (!couponType || !couponValue) return 0;
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  if (couponType === 'percentage') {
    return Math.round(subtotal * couponValue / 100);
  }
  // Fixed flat amount (capped at subtotal)
  return Math.min(couponValue, subtotal);
};

export const selectCoupon = state => state.cart.coupon;

export default cartSlice.reducer;
