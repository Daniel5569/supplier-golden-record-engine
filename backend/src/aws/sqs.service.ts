import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CreateQueueCommand,
  DeleteMessageCommand,
  GetQueueUrlCommand,
  Message,
  QueueDoesNotExist,
  ReceiveMessageCommand,
  SendMessageCommand,
  SQSClient,
} from '@aws-sdk/client-sqs';

export interface NormalizationJob {
  sourceId: string;
  timestamp: string;
}

/**
 * Thin wrapper around the SQS queue that decouples ingestion (fast, bursty
 * writes) from normalization (slower, CPU-bound validation work).
 */
@Injectable()
export class SqsService implements OnModuleInit {
  private readonly logger = new Logger(SqsService.name);
  private readonly client: SQSClient;
  private readonly queueName: string;
  private queueUrl: string | null = null;

  constructor(private readonly config: ConfigService) {
    this.queueName = this.config.get<string>('SQS_NORMALIZATION_QUEUE_NAME', 'normalization-queue');
    this.client = new SQSClient({
      region: this.config.get<string>('AWS_REGION', 'eu-west-1'),
      endpoint: this.config.get<string>('LOCALSTACK_ENDPOINT', 'http://localhost:4566'),
      credentials: {
        accessKeyId: this.config.get<string>('AWS_ACCESS_KEY_ID', 'test'),
        secretAccessKey: this.config.get<string>('AWS_SECRET_ACCESS_KEY', 'test'),
      },
    });
  }

  async onModuleInit() {
    await this.ensureQueue();
  }

  private async ensureQueue() {
    try {
      const existing = await this.client.send(new GetQueueUrlCommand({ QueueName: this.queueName }));
      this.queueUrl = existing.QueueUrl ?? null;
      return;
    } catch (err) {
      if (!(err instanceof QueueDoesNotExist)) {
        this.logger.warn(`Could not look up queue "${this.queueName}" (is LocalStack up?): ${(err as Error).message}`);
        return;
      }
    }
    try {
      const created = await this.client.send(new CreateQueueCommand({ QueueName: this.queueName }));
      this.queueUrl = created.QueueUrl ?? null;
      this.logger.log(`Created SQS queue "${this.queueName}"`);
    } catch (err) {
      this.logger.warn(`Could not create queue "${this.queueName}": ${(err as Error).message}`);
    }
  }

  async sendNormalizationJob(job: NormalizationJob): Promise<void> {
    if (!this.queueUrl) await this.ensureQueue();
    if (!this.queueUrl) return;
    await this.client.send(
      new SendMessageCommand({ QueueUrl: this.queueUrl, MessageBody: JSON.stringify(job) }),
    );
  }

  async receiveMessages(maxMessages = 5, waitTimeSeconds = 5): Promise<Message[]> {
    if (!this.queueUrl) await this.ensureQueue();
    if (!this.queueUrl) return [];
    const res = await this.client.send(
      new ReceiveMessageCommand({
        QueueUrl: this.queueUrl,
        MaxNumberOfMessages: maxMessages,
        WaitTimeSeconds: waitTimeSeconds,
      }),
    );
    return res.Messages ?? [];
  }

  async deleteMessage(receiptHandle: string): Promise<void> {
    if (!this.queueUrl) return;
    await this.client.send(new DeleteMessageCommand({ QueueUrl: this.queueUrl, ReceiptHandle: receiptHandle }));
  }
}
