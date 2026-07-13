import { Global, Module } from '@nestjs/common';
import { DynamoService } from './dynamo.service';
import { SqsService } from './sqs.service';

@Global()
@Module({
  providers: [DynamoService, SqsService],
  exports: [DynamoService, SqsService],
})
export class AwsModule {}
