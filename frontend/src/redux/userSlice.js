
import {  createSlice } from "@reduxjs/toolkit";


;

const authSlice = createSlice({
  name: "auth",

  initialState: {
    user: null,
    loading: true,
    error: null,
  },

  reducers: {
    setUser: (state, action) => {
      state.user = action.payload;
      state.loading = false;
      state.error = null;
    },

    updateCredits: (state, { payload }) => {
      if (state.user?.id === payload.id && Number.isFinite(payload.credits)) {
        state.user.credits = payload.credits;
      }
    },

    sessionUnavailable: (state) => {
      state.loading = false;
      state.error = "Unable to reach Orvix. Please try again.";
    },

    clearUser: (state) => {
      state.user = null;
      state.loading = false;
      state.error = null;
    },
  },
});

export const { setUser, clearUser, updateCredits, sessionUnavailable } = authSlice.actions;
export default authSlice.reducer;
