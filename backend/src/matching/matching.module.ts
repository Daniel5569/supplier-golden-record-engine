import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Supplier } from '../entities/supplier.entity';
import { SupplierField } from '../entities/supplier-field.entity';
import { MatchingService } from './matching.service';

@Module({
  imports: [TypeOrmModule.forFeature([Supplier, SupplierField])],
  providers: [MatchingService],
  exports: [MatchingService],
})
export class MatchingModule {}
