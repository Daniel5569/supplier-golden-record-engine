import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReviewQueueItem } from '../entities/review-queue-item.entity';
import { SupplierField } from '../entities/supplier-field.entity';
import { Supplier } from '../entities/supplier.entity';
import { AuditLogEntry } from '../entities/audit-log-entry.entity';
import { ReviewQueueController } from './review-queue.controller';
import { ReviewQueueService } from './review-queue.service';

@Module({
  imports: [TypeOrmModule.forFeature([ReviewQueueItem, SupplierField, Supplier, AuditLogEntry])],
  controllers: [ReviewQueueController],
  providers: [ReviewQueueService],
})
export class ReviewQueueModule {}
