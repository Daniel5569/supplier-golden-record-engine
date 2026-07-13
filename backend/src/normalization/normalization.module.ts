import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProcessedEvent } from '../entities/processed-event.entity';
import { MatchingModule } from '../matching/matching.module';
import { ConflictResolutionModule } from '../conflict-resolution/conflict-resolution.module';
import { NormalizationConsumerService } from './normalization-consumer.service';

@Module({
  imports: [TypeOrmModule.forFeature([ProcessedEvent]), MatchingModule, ConflictResolutionModule],
  providers: [NormalizationConsumerService],
})
export class NormalizationModule {}
