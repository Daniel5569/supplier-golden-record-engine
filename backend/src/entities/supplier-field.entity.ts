import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Supplier } from './supplier.entity';

export enum SupplierFieldStatus {
  ACTIVE = 'active',
  PENDING_REVIEW = 'pending_review',
  REJECTED = 'rejected',
  SUPERSEDED = 'superseded',
}

export const TRACKED_FIELDS = [
  'ragione_sociale',
  'piva',
  'indirizzo',
  'numero_dipendenti',
  'pec',
  'codice_ateco',
] as const;
export type TrackedField = (typeof TRACKED_FIELDS)[number];

/**
 * One row per (supplier, field, point in time). Keeping history instead of
 * overwriting is what makes the provenance timeline in the UI possible:
 * "dipendenti: 50 da fonte A vs 120 da fonte B -> scelto 120".
 */
@Entity('supplier_fields')
@Index(['supplier', 'fieldName', 'status'])
export class SupplierField {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Supplier, (supplier) => supplier.fields, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'supplierId' })
  supplier: Supplier;

  @Column()
  supplierId: string;

  @Column({ type: 'varchar', length: 64 })
  fieldName: TrackedField | string;

  @Column({ type: 'text' })
  value: string;

  @Column({ type: 'varchar', length: 32 })
  source: string;

  @Column({ type: 'timestamptz' })
  sourceTimestamp: Date;

  @Column({ type: 'float' })
  confidence: number;

  @Column({ type: 'text', nullable: true })
  reasoning: string | null;

  @Column({ type: 'enum', enum: SupplierFieldStatus, default: SupplierFieldStatus.ACTIVE })
  status: SupplierFieldStatus;

  /** DynamoDB raw_events composite key this value was derived from, for full traceability. */
  @Column({ type: 'varchar', length: 128, nullable: true })
  rawEventSourceId: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
