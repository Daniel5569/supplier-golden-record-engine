import { Global, Module } from '@nestjs/common';
import { EventsController } from './events.controller';
import { IngestionFeedService } from './ingestion-feed.service';

@Global()
@Module({
  controllers: [EventsController],
  providers: [IngestionFeedService],
  exports: [IngestionFeedService],
})
export class EventsModule {}
