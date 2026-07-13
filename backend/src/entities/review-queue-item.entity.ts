import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Supplier } from './supplier.entity';

export enum ReviewQueueStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected',
  MODIFIED = 'modified',
}

export interface ReviewCandidateSource {
  source: string;
  value: string;
  timestamp: string;
}

/**
 * A merge decision the conflict-resolution agent was not confident enough
 * (<0.7) to apply automatically. Surfaced in the "coda di revisione" view.
 */
@Entity('review_queue_items')
export class ReviewQueueItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Supplier, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'supplierId' })
  supplier: Supplier;

  @Column()
  supplierId: string;

  @Column({ type: 'varchar', length: 64 })
  fieldName: string;

  @Column({ type: 'text', nullable: true })
  currentValue: string | null;

  @Column({ type: 'text' })
  proposedValue: string;

  @Column({ type: 'float' })
  confidence: number;

  @Column({ type: 'text' })
  reasoning: string;

  @Column({ type: 'jsonb' })
  candidateSources: ReviewCandidateSource[];

  @Column({ type: 'enum', enum: ReviewQueueStatus, default: ReviewQueueStatus.PENDING })
  status: ReviewQueueStatus;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;
}
