import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Supplier } from '../entities/supplier.entity';
import { SupplierField, SupplierFieldStatus, TRACKED_FIELDS } from '../entities/supplier-field.entity';
import { ReviewQueueItem, ReviewQueueStatus } from '../entities/review-queue-item.entity';
import { MatchingService } from '../matching/matching.service';
import { NormalizedSupplierData } from '../normalization/normalized-supplier-data';
import { canonicalizeCompanyName } from '../common/normalize.util';
import { classifyField, resolveIdentityByAuthority, resolveVolatileByRecency } from './deterministic-rules';
import { ClaudeAgentService } from './claude-agent.service';
import { recomputeSupplierStats } from '../common/supplier-stats.util';

const REVIEW_CONFIDENCE_THRESHOLD = 0.7;

export interface ApplyFieldsResult {
  autoResolved: number;
  sentToReview: number;
}

function fieldValue(fieldName: string, data: NormalizedSupplierData): string | undefined {
  switch (fieldName) {
    case 'ragione_sociale':
      return data.ragioneSociale || undefined;
    case 'piva':
      return data.pivaValid ? (data.piva ?? undefined) : undefined;
    case 'indirizzo':
      return data.indirizzo;
    case 'numero_dipendenti':
      return data.numeroDipendenti !== undefined ? String(data.numeroDipendenti) : undefined;
    case 'pec':
      return data.pec;
    case 'codice_ateco':
      return data.codiceAteco;
    default:
      return undefined;
  }
}

/** Orchestrates per-field conflict resolution: deterministic rules first, LLM agent for the rest. */
@Injectable()
export class ConflictResolutionService {
  private readonly logger = new Logger(ConflictResolutionService.name);

  constructor(
    @InjectRepository(Supplier) private readonly suppliers: Repository<Supplier>,
    @InjectRepository(SupplierField) private readonly fields: Repository<SupplierField>,
    @InjectRepository(ReviewQueueItem) private readonly reviewQueue: Repository<ReviewQueueItem>,
    private readonly matching: MatchingService,
    private readonly agent: ClaudeAgentService,
  ) {}

  async applyFields(supplier: Supplier, data: NormalizedSupplierData): Promise<ApplyFieldsResult> {
    let autoResolved = 0;
    let sentToReview = 0;

    for (const fieldName of TRACKED_FIELDS) {
      const incomingValue = fieldValue(fieldName, data);
      if (incomingValue === undefined || incomingValue === '') continue;

      const current = await this.matching.latestActiveField(supplier.id, fieldName);

      if (!current) {
        await this.insertActiveField(supplier, fieldName, incomingValue, data, 1, 'Prima fonte disponibile per questo campo.');
        continue;
      }

      if (current.value.trim().toLowerCase() === incomingValue.trim().toLowerCase()) {
        continue;
      }

      const bucket = classifyField(fieldName);

      if (bucket === 'volatile') {
        const outcome = resolveVolatileByRecency(
          current.value,
          current.sourceTimestamp,
          current.source,
          incomingValue,
          data.sourceTimestamp,
          data.source,
        );
        await this.applyOutcome(supplier, fieldName, current, incomingValue, data, outcome.value, outcome.confidence, outcome.reasoning);
        autoResolved++;
        continue;
      }

      if (bucket === 'identity') {
        const outcome = resolveIdentityByAuthority(current.value, current.source, incomingValue, data.source);
        await this.applyOutcome(supplier, fieldName, current, incomingValue, data, outcome.value, outcome.confidence, outcome.reasoning);
        autoResolved++;
        continue;
      }

      const decision = await this.agent.decide(fieldName, [
        { source: current.source, value: current.value, timestamp: current.sourceTimestamp.toISOString() },
        { source: data.source, value: incomingValue, timestamp: data.sourceTimestamp.toISOString() },
      ]);

      if (decision.confidence >= REVIEW_CONFIDENCE_THRESHOLD) {
        await this.applyOutcome(supplier, fieldName, current, incomingValue, data, decision.value, decision.confidence, decision.reasoning);
        autoResolved++;
      } else {
        await this.reviewQueue.save(
          this.reviewQueue.create({
            supplierId: supplier.id,
            fieldName,
            currentValue: current.value,
            proposedValue: decision.value,
            confidence: decision.confidence,
            reasoning: decision.reasoning,
            candidateSources: [
              { source: current.source, value: current.value, timestamp: current.sourceTimestamp.toISOString() },
              { source: data.source, value: incomingValue, timestamp: data.sourceTimestamp.toISOString() },
            ],
            status: ReviewQueueStatus.PENDING,
          }),
        );
        sentToReview++;
      }
    }

    await recomputeSupplierStats(this.suppliers, this.fields, supplier.id);
    return { autoResolved, sentToReview };
  }

  private async applyOutcome(
    supplier: Supplier,
    fieldName: string,
    current: SupplierField,
    incomingValue: string,
    data: NormalizedSupplierData,
    chosenValue: string,
    confidence: number,
    reasoning: string,
  ): Promise<void> {
    const incomingWon = chosenValue.trim().toLowerCase() === incomingValue.trim().toLowerCase();
    await this.fields.update(current.id, { status: SupplierFieldStatus.SUPERSEDED });
    await this.insertActiveField(
      supplier,
      fieldName,
      chosenValue,
      incomingWon
        ? { source: data.source, sourceTimestamp: data.sourceTimestamp, rawEventSourceId: data.rawEventSourceId }
        : { source: current.source, sourceTimestamp: current.sourceTimestamp, rawEventSourceId: current.rawEventSourceId },
      confidence,
      reasoning,
    );
  }

  private async insertActiveField(
    supplier: Supplier,
    fieldName: string,
    value: string,
    provenance: { source: string; sourceTimestamp: Date; rawEventSourceId: string | null },
    confidence: number,
    reasoning: string,
  ): Promise<void> {
    await this.fields.save(
      this.fields.create({
        supplierId: supplier.id,
        fieldName,
        value,
        source: provenance.source,
        sourceTimestamp: provenance.sourceTimestamp,
        confidence,
        reasoning,
        status: SupplierFieldStatus.ACTIVE,
        rawEventSourceId: provenance.rawEventSourceId,
      }),
    );

    if (fieldName === 'ragione_sociale') {
      await this.suppliers.update(supplier.id, { canonicalName: canonicalizeCompanyName(value) });
    }
    if (fieldName === 'piva' && !supplier.piva) {
      await this.suppliers.update(supplier.id, { piva: value });
    }
  }
}
