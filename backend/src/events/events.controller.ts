import { Controller, Sse } from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { MessageEvent } from '@nestjs/common';
import { IngestionFeedService } from './ingestion-feed.service';

@Controller('events')
export class EventsController {
  constructor(private readonly feed: IngestionFeedService) {}

  @Sse('ingestion')
  ingestion(): Observable<MessageEvent> {
    return this.feed.stream$.pipe(map((event) => ({ data: event }) as MessageEvent));
  }
}
