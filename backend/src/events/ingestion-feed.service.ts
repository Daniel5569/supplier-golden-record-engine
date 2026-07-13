import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';

export interface IngestionFeedEvent {
  type: 'ingested' | 'processed';
  rawEventSourceId: string;
  source: string;
  supplierName?: string;
  wasDuplicate?: boolean;
  conflictsAutoResolved?: number;
  conflictsSentToReview?: number;
  timestamp: string;
}

/** In-memory pub/sub so the /events SSE endpoint can push live pipeline activity to the UI. */
@Injectable()
export class IngestionFeedService {
  private readonly subject = new Subject<IngestionFeedEvent>();
  readonly stream$ = this.subject.asObservable();

  emit(event: IngestionFeedEvent) {
    this.subject.next(event);
  }
}
