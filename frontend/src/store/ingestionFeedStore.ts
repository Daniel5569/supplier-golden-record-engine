import { create } from 'zustand';
import type { IngestionFeedEvent } from '../api/types';

const MAX_EVENTS = 200;

interface IngestionFeedState {
  events: IngestionFeedEvent[];
  ingestedCount: number;
  duplicatesCollapsed: number;
  autoResolvedCount: number;
  sentToReviewCount: number;
  connected: boolean;
  setConnected: (connected: boolean) => void;
  addEvent: (event: IngestionFeedEvent) => void;
  reset: () => void;
}

export const useIngestionFeedStore = create<IngestionFeedState>((set) => ({
  events: [],
  ingestedCount: 0,
  duplicatesCollapsed: 0,
  autoResolvedCount: 0,
  sentToReviewCount: 0,
  connected: false,
  setConnected: (connected) => set({ connected }),
  addEvent: (event) =>
    set((state) => ({
      events: [event, ...state.events].slice(0, MAX_EVENTS),
      ingestedCount: state.ingestedCount + (event.type === 'ingested' ? 1 : 0),
      duplicatesCollapsed: state.duplicatesCollapsed + (event.type === 'processed' && event.wasDuplicate ? 1 : 0),
      autoResolvedCount: state.autoResolvedCount + (event.conflictsAutoResolved ?? 0),
      sentToReviewCount: state.sentToReviewCount + (event.conflictsSentToReview ?? 0),
    })),
  reset: () =>
    set({ events: [], ingestedCount: 0, duplicatesCollapsed: 0, autoResolvedCount: 0, sentToReviewCount: 0 }),
}));
