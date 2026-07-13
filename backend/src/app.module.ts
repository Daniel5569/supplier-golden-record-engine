import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AwsModule } from './aws/aws.module';
import { Supplier } from './entities/supplier.entity';
import { SupplierField } from './entities/supplier-field.entity';
import { ReviewQueueItem } from './entities/review-queue-item.entity';
import { AuditLogEntry } from './entities/audit-log-entry.entity';
import { ProcessedEvent } from './entities/processed-event.entity';
import { IngestionModule } from './ingestion/ingestion.module';
import { NormalizationModule } from './normalization/normalization.module';
import { MatchingModule } from './matching/matching.module';
import { ConflictResolutionModule } from './conflict-resolution/conflict-resolution.module';
import { SuppliersModule } from './suppliers/suppliers.module';
import { ReviewQueueModule } from './review-queue/review-queue.module';
import { EventsModule } from './events/events.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.get<string>('POSTGRES_HOST', 'localhost'),
        port: config.get<number>('POSTGRES_PORT', 5432),
        username: config.get<string>('POSTGRES_USER', 'sgre'),
        password: config.get<string>('POSTGRES_PASSWORD', 'sgre'),
        database: config.get<string>('POSTGRES_DB', 'sgre'),
        entities: [Supplier, SupplierField, ReviewQueueItem, AuditLogEntry, ProcessedEvent],
        synchronize: true,
      }),
    }),
    AwsModule,
    EventsModule,
    IngestionModule,
    NormalizationModule,
    MatchingModule,
    ConflictResolutionModule,
    SuppliersModule,
    ReviewQueueModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
