import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Immutable trail of every human decision made in the review queue. */
@Entity('audit_log_entries')
export class AuditLogEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: true })
  reviewQueueItemId: string | null;

  @Column({ type: 'varchar', length: 64 })
  action: string;

  @Column({ type: 'varchar', length: 64, default: 'demo-user' })
  actor: string;

  @Column({ type: 'jsonb' })
  detail: Record<string, unknown>;

  @CreateDateColumn()
  createdAt: Date;
}
