import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Supplier } from '../entities/supplier.entity';
import { SupplierField, SupplierFieldStatus } from '../entities/supplier-field.entity';
import { NormalizedSupplierData } from '../normalization/normalized-supplier-data';

interface FuzzyCandidate {
  id: string;
  canonicalName: string;
  nameSim: number;
  addrSim: number | null;
}

export interface MatchResult {
  supplier: Supplier;
  isDuplicate: boolean;
}

/**
 * Deterministic key (P.IVA) first, fuzzy trigram similarity on name + address
 * second. Thresholds are configurable via env because "same supplier" is a
 * business judgment call, not a fixed constant.
 */
@Injectable()
export class MatchingService implements OnModuleInit {
  private readonly logger = new Logger(MatchingService.name);
  private readonly nameSimilarityFloor: number;
  private readonly combinedMatchThreshold: number;

  constructor(
    @InjectRepository(Supplier) private readonly suppliers: Repository<Supplier>,
    @InjectRepository(SupplierField) private readonly fields: Repository<SupplierField>,
    private readonly config: ConfigService,
  ) {
    this.nameSimilarityFloor = Number(this.config.get('MATCHING_NAME_SIMILARITY_FLOOR', '0.3'));
    this.combinedMatchThreshold = Number(this.config.get('MATCHING_COMBINED_THRESHOLD', '0.45'));
  }

  async onModuleInit() {
    try {
      await this.suppliers.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');
      await this.suppliers.query(
        'CREATE INDEX IF NOT EXISTS idx_suppliers_canonical_name_trgm ON suppliers USING gin ("canonicalName" gin_trgm_ops)',
      );
      await this.suppliers.query(
        'CREATE INDEX IF NOT EXISTS idx_supplier_fields_value_trgm ON supplier_fields USING gin (value gin_trgm_ops)',
      );
    } catch (err) {
      this.logger.warn(`Could not enable pg_trgm (is Postgres up?): ${(err as Error).message}`);
    }
  }

  async findOrCreateMatch(data: NormalizedSupplierData): Promise<MatchResult> {
    if (data.piva && data.pivaValid) {
      const existing = await this.suppliers.findOne({ where: { piva: data.piva } });
      if (existing) return { supplier: existing, isDuplicate: true };

      const created = await this.suppliers.save(
        this.suppliers.create({ piva: data.piva, canonicalName: data.ragioneSocialeCanonical }),
      );
      return { supplier: created, isDuplicate: false };
    }

    const fuzzyMatch = await this.findFuzzyMatch(data);
    if (fuzzyMatch) {
      const supplier = await this.suppliers.findOneByOrFail({ id: fuzzyMatch.id });
      return { supplier, isDuplicate: true };
    }

    const created = await this.suppliers.save(
      this.suppliers.create({ piva: data.piva, canonicalName: data.ragioneSocialeCanonical }),
    );
    return { supplier: created, isDuplicate: false };
  }

  private async findFuzzyMatch(data: NormalizedSupplierData): Promise<FuzzyCandidate | null> {
    if (!data.ragioneSocialeCanonical) return null;

    const candidates: FuzzyCandidate[] = await this.suppliers.query(
      `
      SELECT s.id,
             s."canonicalName" AS "canonicalName",
             similarity(s."canonicalName", $1) AS "nameSim",
             (
               SELECT similarity(sf.value, $2)
               FROM supplier_fields sf
               WHERE sf."supplierId" = s.id AND sf."fieldName" = 'indirizzo' AND sf.status = 'active'
               ORDER BY sf."createdAt" DESC
               LIMIT 1
             ) AS "addrSim"
      FROM suppliers s
      WHERE similarity(s."canonicalName", $1) > $3
      ORDER BY "nameSim" DESC
      LIMIT 5
      `,
      [data.ragioneSocialeCanonical, data.indirizzo ?? '', this.nameSimilarityFloor],
    );

    let best: FuzzyCandidate | null = null;
    let bestScore = 0;
    for (const candidate of candidates) {
      const addrSim = candidate.addrSim ?? 0;
      const score = data.indirizzo && candidate.addrSim !== null
        ? candidate.nameSim * 0.7 + addrSim * 0.3
        : candidate.nameSim;
      if (score > bestScore) {
        bestScore = score;
        best = candidate;
      }
    }

    return best && bestScore >= this.combinedMatchThreshold ? best : null;
  }

  async latestActiveField(supplierId: string, fieldName: string): Promise<SupplierField | null> {
    return this.fields.findOne({
      where: { supplierId, fieldName, status: SupplierFieldStatus.ACTIVE },
      order: { createdAt: 'DESC' },
    });
  }
}
