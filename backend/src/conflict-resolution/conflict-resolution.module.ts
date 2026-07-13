import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Supplier } from '../entities/supplier.entity';
import { SupplierField } from '../entities/supplier-field.entity';
import { ReviewQueueItem } from '../entities/review-queue-item.entity';
import { MatchingModule } from '../matching/matching.module';
import { ConflictResolutionService } from './conflict-resolution.service';
import { ClaudeAgentService } from './claude-agent.service';

@Module({
  imports: [TypeOrmModule.forFeature([Supplier, SupplierField, ReviewQueueItem]), MatchingModule],
  providers: [ConflictResolutionService, ClaudeAgentService],
  exports: [ConflictResolutionService],
})
export class ConflictResolutionModule {}
