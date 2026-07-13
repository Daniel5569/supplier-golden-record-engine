import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DynamoService } from '../aws/dynamo.service';
import { SqsService, NormalizationJob } from '../aws/sqs.service';
import { IngestionFeedService } from '../events/ingestion-feed.service';
import { ProcessedEvent } from '../entities/processed-event.entity';
import { MatchingService } from '../matching/matching.service';
import { ConflictResolutionService } from '../conflict-resolution/conflict-resolution.service';
import { normalizeRow } from './normalize';
import { RawSupplierRow } from '../ingestion/raw-supplier-row';

/**
 * SQS consumer, implemented as a long-poll loop inside the Nest app rather
 * than a separate process. Keeps the demo's docker-compose to one backend
 * container while still genuinely decoupling ingestion from processing.
 */
@Injectable()
export class NormalizationConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NormalizationConsumerService.name);
  private stopped = false;
  private loopPromise: Promise<void> | null = null;

  constructor(
    private readonly dynamo: DynamoService,
    private readonly sqs: SqsService,
    private readonly matching: MatchingService,
    private readonly conflictResolution: ConflictResolutionService,
    private readonly feed: IngestionFeedService,
    @InjectRepository(ProcessedEvent) private readonly processedEvents: Repository<ProcessedEvent>,
  ) {}

  onModuleInit() {
    this.loopPromise = this.pollLoop();
  }

  async onModuleDestroy() {
    this.stopped = true;
    await this.loopPromise;
  }

  private async pollLoop(): Promise<void> {
    while (!this.stopped) {
      try {
        const messages = await this.sqs.receiveMessages(5, 5);
        for (const message of messages) {
          await this.processMessage(message.Body, message.ReceiptHandle);
        }
      } catch (err) {
        this.logger.warn(`Poll loop error: ${(err as Error).message}`);
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  }

  private async processMessage(body: string | undefined, receiptHandle: string | undefined): Promise<void> {
    if (!body) return;
    try {
      const job = JSON.parse(body) as NormalizationJob;
      const rawEvent = await this.dynamo.getRawEvent(job.sourceId, job.timestamp);
      if (!rawEvent) {
        this.logger.warn(`No raw event found for ${job.sourceId}/${job.timestamp}`);
        return;
      }

      const normalized = normalizeRow(
        rawEvent.payload as unknown as RawSupplierRow,
        rawEvent.source,
        new Date(rawEvent.timestamp),
        rawEvent.sourceId,
      );

      const { supplier, isDuplicate } = await this.matching.findOrCreateMatch(normalized);
      const { autoResolved, sentToReview } = await this.conflictResolution.applyFields(supplier, normalized);

      await this.processedEvents.save(
        this.processedEvents.create({
          rawEventSourceId: rawEvent.sourceId,
          source: rawEvent.source,
          matchedSupplierId: supplier.id,
          supplierName: normalized.ragioneSociale,
          wasDuplicate: isDuplicate,
          conflictsAutoResolved: autoResolved,
          conflictsSentToReview: sentToReview,
        }),
      );

      this.feed.emit({
        type: 'processed',
        rawEventSourceId: rawEvent.sourceId,
        source: rawEvent.source,
        supplierName: normalized.ragioneSociale,
        wasDuplicate: isDuplicate,
        conflictsAutoResolved: autoResolved,
        conflictsSentToReview: sentToReview,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      this.logger.error(`Failed to process message: ${(err as Error).message}`);
    } finally {
      if (receiptHandle) await this.sqs.deleteMessage(receiptHandle);
    }
  }
}
