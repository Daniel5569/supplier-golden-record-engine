import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Supplier } from '../entities/supplier.entity';
import { SupplierField } from '../entities/supplier-field.entity';
import { ProcessedEvent } from '../entities/processed-event.entity';
import { ReviewQueueItem, ReviewQueueStatus } from '../entities/review-queue-item.entity';

@Injectable()
export class SuppliersService {
  constructor(
    @InjectRepository(Supplier) private readonly suppliers: Repository<Supplier>,
    @InjectRepository(SupplierField) private readonly fields: Repository<SupplierField>,
    @InjectRepository(ProcessedEvent) private readonly processedEvents: Repository<ProcessedEvent>,
    @InjectRepository(ReviewQueueItem) private readonly reviewQueue: Repository<ReviewQueueItem>,
  ) {}

  async list() {
    const suppliers = await this.suppliers.find({ order: { updatedAt: 'DESC' } });
    return suppliers.map((s) => ({
      id: s.id,
      piva: s.piva,
      canonicalName: s.canonicalName,
      completeness: s.completeness,
      averageConfidence: s.averageConfidence,
      updatedAt: s.updatedAt,
    }));
  }

  async detail(id: string) {
    const supplier = await this.suppliers.findOneBy({ id });
    if (!supplier) throw new NotFoundException('Fornitore non trovato');

    const allFields = await this.fields.find({ where: { supplierId: id }, order: { fieldName: 'ASC', createdAt: 'ASC' } });
    const timeline: Record<string, SupplierField[]> = {};
    for (const field of allFields) {
      (timeline[field.fieldName] ??= []).push(field);
    }

    const pendingReviews = await this.reviewQueue.find({
      where: { supplierId: id, status: ReviewQueueStatus.PENDING },
    });

    return { supplier, timeline, pendingReviews };
  }

  async metrics() {
    const [totalIngested, duplicatesCollapsed, totalSuppliers, pendingReview] = await Promise.all([
      this.processedEvents.count(),
      this.processedEvents.count({ where: { wasDuplicate: true } }),
      this.suppliers.count(),
      this.reviewQueue.count({ where: { status: ReviewQueueStatus.PENDING } }),
    ]);

    const sums = await this.processedEvents
      .createQueryBuilder('pe')
      .select('COALESCE(SUM(pe."conflictsAutoResolved"), 0)', 'autoResolved')
      .addSelect('COALESCE(SUM(pe."conflictsSentToReview"), 0)', 'sentToReview')
      .getRawOne<{ autoResolved: string; sentToReview: string }>();

    return {
      totalIngested,
      totalSuppliers,
      duplicatesCollapsed,
      dedupRate: totalIngested ? duplicatesCollapsed / totalIngested : 0,
      conflictsAutoResolved: Number(sums?.autoResolved ?? 0),
      conflictsSentToReview: Number(sums?.sentToReview ?? 0),
      conflictsPendingReview: pendingReview,
    };
  }
}
