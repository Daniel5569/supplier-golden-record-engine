import { Repository } from 'typeorm';
import { Supplier } from '../entities/supplier.entity';
import { SupplierField, SupplierFieldStatus, TRACKED_FIELDS } from '../entities/supplier-field.entity';

export async function recomputeSupplierStats(
  suppliers: Repository<Supplier>,
  fields: Repository<SupplierField>,
  supplierId: string,
): Promise<void> {
  const activeFields = await fields.find({ where: { supplierId, status: SupplierFieldStatus.ACTIVE } });
  const completeness = activeFields.length / TRACKED_FIELDS.length;
  const averageConfidence = activeFields.length
    ? activeFields.reduce((sum, f) => sum + f.confidence, 0) / activeFields.length
    : 0;
  await suppliers.update(supplierId, { completeness, averageConfidence });
}
