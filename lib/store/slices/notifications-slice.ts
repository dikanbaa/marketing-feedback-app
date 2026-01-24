import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { AppDispatch, RootState } from "../store";

type NotificationsState = {
  unreadCount: number;
  status: "idle" | "loading" | "succeeded" | "failed";
  userId: string | null;
  lastFetchedAt: number | null;
};

const initialState: NotificationsState = {
  unreadCount: 0,
  status: "idle",
  userId: null,
  lastFetchedAt: null,
};

const notificationsSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: {
    setUnreadCount(state, action: PayloadAction<number>) {
      state.unreadCount = action.payload;
    },
    setStatus(state, action: PayloadAction<NotificationsState["status"]>) {
      state.status = action.payload;
    },
    setUserId(state, action: PayloadAction<string | null>) {
      state.userId = action.payload;
    },
    setLastFetchedAt(state, action: PayloadAction<number | null>) {
      state.lastFetchedAt = action.payload;
    },
    resetNotifications() {
      return initialState;
    },
  },
});

export const {
  setUnreadCount,
  setStatus,
  setUserId,
  setLastFetchedAt,
  resetNotifications,
} = notificationsSlice.actions;

export const selectNotifications = (state: RootState) => state.notifications;
export const selectUnreadCount = (state: RootState) => state.notifications.unreadCount;

export const loadUnreadCount =
  (userId: string | null) => async (dispatch: AppDispatch, getState: () => RootState) => {
    if (!userId) {
      dispatch(resetNotifications());
      return;
    }

    const state = selectNotifications(getState());
    if (state.status === "loading") return;

    const now = Date.now();
    if (state.userId === userId && state.lastFetchedAt && now - state.lastFetchedAt < 20000) {
      return;
    }

    dispatch(setUserId(userId));
    dispatch(setStatus("loading"));

    try {
      const response = await fetch("/api/notifications/unread-count", { cache: "no-store" });
      if (!response.ok) throw new Error("Request failed");
      const data = (await response.json()) as { count?: number };
      dispatch(setUnreadCount(typeof data.count === "number" ? data.count : 0));
      dispatch(setStatus("succeeded"));
      dispatch(setLastFetchedAt(Date.now()));
    } catch {
      dispatch(setUnreadCount(0));
      dispatch(setStatus("failed"));
      dispatch(setLastFetchedAt(Date.now()));
    }
  };

export default notificationsSlice.reducer;
