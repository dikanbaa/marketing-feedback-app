import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { voteOnFeedback } from "@/app/actions/vote";
import type { AppDispatch, RootState } from "../store";

type VoteEntry = {
  score: number;
  userVote: 1 | null;
  isPending: boolean;
};

type VotesState = {
  byId: Record<string, VoteEntry>;
};

const initialState: VotesState = {
  byId: {},
};

const votesSlice = createSlice({
  name: "votes",
  initialState,
  reducers: {
    hydrateVotes(
      state,
      action: PayloadAction<Array<{ feedbackId: string; score: number; userVote: 1 | null }>>,
    ) {
      for (const entry of action.payload) {
        const existing = state.byId[entry.feedbackId];
        if (existing?.isPending) continue;
        state.byId[entry.feedbackId] = {
          score: Math.max(0, entry.score),
          userVote: entry.userVote,
          isPending: existing?.isPending ?? false,
        };
      }
    },
    setVoteState(
      state,
      action: PayloadAction<{ feedbackId: string; score: number; userVote: 1 | null }>,
    ) {
      const existing = state.byId[action.payload.feedbackId];
      state.byId[action.payload.feedbackId] = {
        score: Math.max(0, action.payload.score),
        userVote: action.payload.userVote,
        isPending: existing?.isPending ?? false,
      };
    },
    setVotePending(state, action: PayloadAction<{ feedbackId: string; isPending: boolean }>) {
      const existing = state.byId[action.payload.feedbackId];
      state.byId[action.payload.feedbackId] = {
        score: existing?.score ?? 0,
        userVote: existing?.userVote ?? null,
        isPending: action.payload.isPending,
      };
    },
  },
});

export const { hydrateVotes, setVoteState, setVotePending } = votesSlice.actions;

export const selectVoteEntry = (state: RootState, feedbackId: string) =>
  state.votes.byId[feedbackId];

export const toggleVote =
  ({ feedbackId, canVote }: { feedbackId: string; canVote: boolean }) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    if (!canVote) return;

    const current = selectVoteEntry(getState(), feedbackId) ?? {
      score: 0,
      userVote: null,
      isPending: false,
    };

    if (current.isPending) return;

    const nextUserVote = current.userVote === 1 ? null : 1;
    const nextScore = Math.max(0, current.score + (current.userVote === 1 ? -1 : 1));

    dispatch(setVoteState({ feedbackId, score: nextScore, userVote: nextUserVote }));
    dispatch(setVotePending({ feedbackId, isPending: true }));

    try {
      const res = await voteOnFeedback({ feedbackId });
      dispatch(setVoteState({ feedbackId, score: res.voteScore, userVote: res.userVote }));
    } catch {
      dispatch(setVoteState({ feedbackId, score: current.score, userVote: current.userVote }));
    } finally {
      dispatch(setVotePending({ feedbackId, isPending: false }));
    }
  };

export default votesSlice.reducer;
