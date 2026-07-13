import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * One row per raw event that made it through the pipeline. Exists purely
 * for dashboard metrics and the live-ingestion feed (SSE) — not part of
 * the golden record itself.
 */
@Entity('processed_events')
export class ProcessedEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 128 })
  rawEventSourceId: string;

  @Column({ type: 'varchar', length: 32 })
  source: string;

  @Column({ type: 'uuid', nullable: true })
  matchedSupplierId: string | null;

  @Column({ type: 'varchar', length: 255 })
  supplierName: string;

  @Column({ default: false })
  wasDuplicate: boolean;

  @Column({ default: 0 })
  conflictsAutoResolved: number;

  @Column({ default: 0 })
  conflictsSentToReview: number;

  @CreateDateColumn()
  createdAt: Date;
}
