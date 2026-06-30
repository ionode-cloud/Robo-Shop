import { createSlice } from '@reduxjs/toolkit';

const cartSlice = createSlice({
  name: 'cart',
  initialState: {
    items: [],
    coupon: null,
    couponDiscount: 0,
  },
  reducers: {
    addToCart: (state, action) => {
      const existing = state.items.find(item => item.id === action.payload.id);
      if (existing) {
        existing.quantity += 1;
      } else {
        state.items.push({ ...action.payload, quantity: 1 });
      }
    },
    removeFromCart: (state, action) => {
      state.items = state.items.filter(item => item.id !== action.payload);
    },
    updateQuantity: (state, action) => {
      const { id, quantity } = action.payload;
      const item = state.items.find(i => i.id === id);
      if (item) {
        if (quantity <= 0) {
          state.items = state.items.filter(i => i.id !== id);
        } else {
          item.quantity = quantity;
        }
      }
    },
    applyCoupon: (state, action) => {
      const validCoupons = {
        'ROBO10': 10,
        'SAVE20': 20,
        'IOT15': 15,
      };
      const discount = validCoupons[action.payload.toUpperCase()];
      if (discount) {
        state.coupon = action.payload.toUpperCase();
        state.couponDiscount = discount;
      }
    },
    removeCoupon: (state) => {
      state.coupon = null;
      state.couponDiscount = 0;
    },
    clearCart: (state) => {
      state.items = [];
      state.coupon = null;
      state.couponDiscount = 0;
    },
  },
});

export const { addToCart, removeFromCart, updateQuantity, applyCoupon, removeCoupon, clearCart } = cartSlice.actions;

export const selectCartItems = state => state.cart.items;
export const selectCartCount = state => state.cart.items.reduce((sum, i) => sum + i.quantity, 0);
export const selectCartSubtotal = state => state.cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
export const selectCartDiscount = state => state.cart.couponDiscount;
export const selectCoupon = state => state.cart.coupon;

export default cartSlice.reducer;
