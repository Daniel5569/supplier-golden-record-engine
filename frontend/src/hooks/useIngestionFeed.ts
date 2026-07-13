import { useEffect } from 'react';
import { API_BASE_URL } from '../api/client';
import { useIngestionFeedStore } from '../store/ingestionFeedStore';
import type { IngestionFeedEvent } from '../api/types';

/** Subscribes to the backend's SSE ingestion feed and streams events into the Zustand store. */
export function useIngestionFeed() {
  const addEvent = useIngestionFeedStore((s) => s.addEvent);
  const setConnected = useIngestionFeedStore((s) => s.setConnected);

  useEffect(() => {
    const source = new EventSource(`${API_BASE_URL}/events/ingestion`);

    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.onmessage = (message) => {
      try {
        const event = JSON.parse(message.data) as IngestionFeedEvent;
        addEvent(event);
      } catch {
        // ignore malformed frame
      }
    };

    return () => {
      source.close();
      setConnected(false);
    };
  }, [addEvent, setConnected]);
}
