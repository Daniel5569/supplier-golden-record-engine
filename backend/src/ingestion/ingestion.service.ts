import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { parse } from 'csv-parse/sync';
import { DynamoService } from '../aws/dynamo.service';
import { SqsService } from '../aws/sqs.service';
import { IngestionFeedService } from '../events/ingestion-feed.service';
import { IngestionSource, RawSupplierRow } from './raw-supplier-row';

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly dynamo: DynamoService,
    private readonly sqs: SqsService,
    private readonly feed: IngestionFeedService,
  ) {}

  parseCsv(buffer: Buffer): RawSupplierRow[] {
    return parse(buffer, { columns: true, skip_empty_lines: true, trim: true }) as RawSupplierRow[];
  }

  async ingestRows(rows: RawSupplierRow[], source: IngestionSource): Promise<{ ingested: number }> {
    for (const row of rows) {
      await this.ingestOne(row, source);
    }
    return { ingested: rows.length };
  }

  private async ingestOne(row: RawSupplierRow, source: IngestionSource): Promise<void> {
    const sourceId = randomUUID();
    const timestamp = row.timestamp ? new Date(row.timestamp).toISOString() : new Date().toISOString();

    await this.dynamo.putRawEvent({ sourceId, timestamp, source, payload: { ...row } });
    await this.sqs.sendNormalizationJob({ sourceId, timestamp });

    this.feed.emit({
      type: 'ingested',
      rawEventSourceId: sourceId,
      source,
      supplierName: row.ragione_sociale,
      timestamp: new Date().toISOString(),
    });

    this.logger.debug(`Ingested raw event ${sourceId} from ${source}`);
  }
}
