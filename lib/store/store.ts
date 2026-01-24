import { configureStore } from "@reduxjs/toolkit";

import votesReducer from "./slices/votes-slice";
import notificationsReducer from "./slices/notifications-slice";
import feedbackFormReducer from "./slices/feedback-form-slice";

export const store = configureStore({
  reducer: {
    votes: votesReducer,
    notifications: notificationsReducer,
    feedbackForm: feedbackFormReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
