import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReviewQueueItem, ReviewQueueStatus } from '../entities/review-queue-item.entity';
import { SupplierField, SupplierFieldStatus } from '../entities/supplier-field.entity';
import { Supplier } from '../entities/supplier.entity';
import { AuditLogEntry } from '../entities/audit-log-entry.entity';
import { recomputeSupplierStats } from '../common/supplier-stats.util';

@Injectable()
export class ReviewQueueService {
  constructor(
    @InjectRepository(ReviewQueueItem) private readonly reviewQueue: Repository<ReviewQueueItem>,
    @InjectRepository(SupplierField) private readonly fields: Repository<SupplierField>,
    @InjectRepository(Supplier) private readonly suppliers: Repository<Supplier>,
    @InjectRepository(AuditLogEntry) private readonly auditLog: Repository<AuditLogEntry>,
  ) {}

  async list() {
    return this.reviewQueue.find({
      where: { status: ReviewQueueStatus.PENDING },
      relations: { supplier: true },
      order: { createdAt: 'ASC' },
    });
  }

  async accept(id: string) {
    const item = await this.getPendingOrThrow(id);
    await this.applyValue(item, item.proposedValue, 'human_review_accept');
    await this.resolve(item, ReviewQueueStatus.ACCEPTED, 'accept', { appliedValue: item.proposedValue });
    return { status: 'accepted' };
  }

  async reject(id: string) {
    const item = await this.getPendingOrThrow(id);
    await this.resolve(item, ReviewQueueStatus.REJECTED, 'reject', { keptValue: item.currentValue });
    return { status: 'rejected' };
  }

  async modify(id: string, value: string) {
    if (!value?.trim()) throw new BadRequestException('Il valore modificato non puo\' essere vuoto');
    const item = await this.getPendingOrThrow(id);
    await this.applyValue(item, value, 'human_review_modify');
    await this.resolve(item, ReviewQueueStatus.MODIFIED, 'modify', { originalProposal: item.proposedValue, appliedValue: value });
    return { status: 'modified' };
  }

  private async getPendingOrThrow(id: string): Promise<ReviewQueueItem> {
    const item = await this.reviewQueue.findOneBy({ id });
    if (!item) throw new NotFoundException('Elemento di revisione non trovato');
    if (item.status !== ReviewQueueStatus.PENDING) {
      throw new BadRequestException('Questo elemento e\' gia\' stato risolto');
    }
    return item;
  }

  private async applyValue(item: ReviewQueueItem, value: string, source: string): Promise<void> {
    const current = await this.fields.findOne({
      where: { supplierId: item.supplierId, fieldName: item.fieldName, status: SupplierFieldStatus.ACTIVE },
      order: { createdAt: 'DESC' },
    });
    if (current) {
      await this.fields.update(current.id, { status: SupplierFieldStatus.SUPERSEDED });
    }
    await this.fields.save(
      this.fields.create({
        supplierId: item.supplierId,
        fieldName: item.fieldName,
        value,
        source,
        sourceTimestamp: new Date(),
        confidence: 1,
        reasoning: `Deciso in revisione umana. Proposta originale dell'agente (confidenza ${item.confidence.toFixed(2)}): "${item.proposedValue}". ${item.reasoning}`,
        status: SupplierFieldStatus.ACTIVE,
        rawEventSourceId: null,
      }),
    );
    await recomputeSupplierStats(this.suppliers, this.fields, item.supplierId);
  }

  private async resolve(
    item: ReviewQueueItem,
    status: ReviewQueueStatus,
    action: string,
    detail: Record<string, unknown>,
  ): Promise<void> {
    await this.reviewQueue.update(item.id, { status, resolvedAt: new Date() });
    await this.auditLog.save(
      this.auditLog.create({
        reviewQueueItemId: item.id,
        action,
        detail: { supplierId: item.supplierId, fieldName: item.fieldName, ...detail },
      }),
    );
  }
}
