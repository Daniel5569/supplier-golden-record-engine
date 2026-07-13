import { Column, CreateDateColumn, Entity, Index, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { SupplierField } from './supplier-field.entity';

/**
 * The golden record itself: one row per real-world supplier. Field VALUES
 * live in supplier_field (with provenance); this row only holds identity
 * and denormalized display columns refreshed whenever a field changes.
 */
@Entity('suppliers')
export class Supplier {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true, where: '"piva" IS NOT NULL' })
  @Column({ type: 'varchar', length: 11, nullable: true })
  piva: string | null;

  @Column({ type: 'varchar', length: 255 })
  canonicalName: string;

  @Column({ type: 'float', default: 0 })
  completeness: number;

  @Column({ type: 'float', default: 0 })
  averageConfidence: number;

  @OneToMany(() => SupplierField, (field) => field.supplier)
  fields: SupplierField[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
