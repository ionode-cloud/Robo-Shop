import { createSlice } from '@reduxjs/toolkit';

const wishlistSlice = createSlice({
  name: 'wishlist',
  initialState: {
    items: [],
  },
  reducers: {
    toggleWishlist: (state, action) => {
      const productId = action.payload._id || action.payload.id;
      const exists = state.items.find(item => (item._id || item.id) === productId);
      if (exists) {
        state.items = state.items.filter(item => (item._id || item.id) !== productId);
      } else {
        state.items.push({
          ...action.payload,
          id: productId,
          _id: productId
        });
      }
    },
    removeFromWishlist: (state, action) => {
      const productId = action.payload;
      state.items = state.items.filter(item => (item._id || item.id) !== productId);
    },
    clearWishlist: (state) => {
      state.items = [];
    },
  },
});

export const { toggleWishlist, removeFromWishlist, clearWishlist } = wishlistSlice.actions;

export const selectWishlistItems = state => state.wishlist.items;
export const selectWishlistCount = state => state.wishlist.items.length;
export const selectIsWishlisted = id => state => state.wishlist.items.some(item => (item._id || item.id) === id);

export default wishlistSlice.reducer;
