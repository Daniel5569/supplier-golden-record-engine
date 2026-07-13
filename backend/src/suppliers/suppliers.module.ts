import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Supplier } from '../entities/supplier.entity';
import { SupplierField } from '../entities/supplier-field.entity';
import { ProcessedEvent } from '../entities/processed-event.entity';
import { ReviewQueueItem } from '../entities/review-queue-item.entity';
import { SuppliersController } from './suppliers.controller';
import { SuppliersService } from './suppliers.service';

@Module({
  imports: [TypeOrmModule.forFeature([Supplier, SupplierField, ProcessedEvent, ReviewQueueItem])],
  controllers: [SuppliersController],
  providers: [SuppliersService],
})
export class SuppliersModule {}
