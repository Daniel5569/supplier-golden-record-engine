import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CreateTableCommand,
  DynamoDBClient,
  ListTablesCommand,
  ResourceInUseException,
} from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';

export interface RawEvent {
  sourceId: string;
  timestamp: string;
  source: 'erp_csv' | 'data_provider' | 'scraped';
  payload: Record<string, unknown>;
}

/**
 * Append-only log of raw ingestion events. This is intentionally DynamoDB
 * (not Postgres): high write volume, no joins, keyed lookup by sourceId,
 * never updated after insert.
 */
@Injectable()
export class DynamoService implements OnModuleInit {
  private readonly logger = new Logger(DynamoService.name);
  private readonly client: DynamoDBClient;
  private readonly doc: DynamoDBDocumentClient;
  readonly tableName: string;

  constructor(private readonly config: ConfigService) {
    this.tableName = this.config.get<string>('DYNAMODB_RAW_EVENTS_TABLE', 'raw_events');
    this.client = new DynamoDBClient({
      region: this.config.get<string>('AWS_REGION', 'eu-west-1'),
      endpoint: this.config.get<string>('LOCALSTACK_ENDPOINT', 'http://localhost:4566'),
      credentials: {
        accessKeyId: this.config.get<string>('AWS_ACCESS_KEY_ID', 'test'),
        secretAccessKey: this.config.get<string>('AWS_SECRET_ACCESS_KEY', 'test'),
      },
    });
    this.doc = DynamoDBDocumentClient.from(this.client);
  }

  async onModuleInit() {
    await this.ensureTable();
  }

  private async ensureTable() {
    try {
      const existing = await this.client.send(new ListTablesCommand({}));
      if (existing.TableNames?.includes(this.tableName)) return;

      await this.client.send(
        new CreateTableCommand({
          TableName: this.tableName,
          BillingMode: 'PAY_PER_REQUEST',
          AttributeDefinitions: [
            { AttributeName: 'sourceId', AttributeType: 'S' },
            { AttributeName: 'timestamp', AttributeType: 'S' },
          ],
          KeySchema: [
            { AttributeName: 'sourceId', KeyType: 'HASH' },
            { AttributeName: 'timestamp', KeyType: 'RANGE' },
          ],
        }),
      );
      this.logger.log(`Created DynamoDB table "${this.tableName}"`);
    } catch (err) {
      if (err instanceof ResourceInUseException) return;
      this.logger.warn(
        `Could not verify/create DynamoDB table "${this.tableName}" (is LocalStack up?): ${(err as Error).message}`,
      );
    }
  }

  async putRawEvent(event: RawEvent): Promise<void> {
    await this.doc.send(new PutCommand({ TableName: this.tableName, Item: event }));
  }

  async getRawEvent(sourceId: string, timestamp: string): Promise<RawEvent | null> {
    const res = await this.doc.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'sourceId = :sid AND #ts = :ts',
        ExpressionAttributeNames: { '#ts': 'timestamp' },
        ExpressionAttributeValues: { ':sid': sourceId, ':ts': timestamp },
      }),
    );
    return (res.Items?.[0] as RawEvent) ?? null;
  }
}
