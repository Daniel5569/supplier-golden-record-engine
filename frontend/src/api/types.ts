export type FieldStatus = 'active' | 'pending_review' | 'rejected' | 'superseded';

export interface SupplierListItem {
  id: string;
  piva: string | null;
  canonicalName: string;
  completeness: number;
  averageConfidence: number;
  updatedAt: string;
}

export interface SupplierField {
  id: string;
  fieldName: string;
  value: string;
  source: string;
  sourceTimestamp: string;
  confidence: number;
  reasoning: string | null;
  status: FieldStatus;
  rawEventSourceId: string | null;
  createdAt: string;
}

export interface ReviewCandidateSource {
  source: string;
  value: string;
  timestamp: string;
}

export type ReviewQueueStatus = 'pending' | 'accepted' | 'rejected' | 'modified';

export interface ReviewQueueItem {
  id: string;
  supplierId: string;
  supplier?: { id: string; canonicalName: string; piva: string | null };
  fieldName: string;
  currentValue: string | null;
  proposedValue: string;
  confidence: number;
  reasoning: string;
  candidateSources: ReviewCandidateSource[];
  status: ReviewQueueStatus;
  createdAt: string;
  resolvedAt: string | null;
}

export interface SupplierDetail {
  supplier: SupplierListItem & { createdAt: string };
  timeline: Record<string, SupplierField[]>;
  pendingReviews: ReviewQueueItem[];
}

export interface DashboardMetrics {
  totalIngested: number;
  totalSuppliers: number;
  duplicatesCollapsed: number;
  dedupRate: number;
  conflictsAutoResolved: number;
  conflictsSentToReview: number;
  conflictsPendingReview: number;
}

export interface IngestionFeedEvent {
  type: 'ingested' | 'processed';
  rawEventSourceId: string;
  source: string;
  supplierName?: string;
  wasDuplicate?: boolean;
  conflictsAutoResolved?: number;
  conflictsSentToReview?: number;
  timestamp: string;
}
