import type {
  DashboardMetrics,
  ReviewQueueItem,
  SupplierDetail,
  SupplierListItem,
} from './types';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${body}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  getMetrics: () => request<DashboardMetrics>('/suppliers/metrics'),
  listSuppliers: () => request<SupplierListItem[]>('/suppliers'),
  getSupplier: (id: string) => request<SupplierDetail>(`/suppliers/${id}`),

  listReviewQueue: () => request<ReviewQueueItem[]>('/review-queue'),
  acceptReview: (id: string) => request(`/review-queue/${id}/accept`, { method: 'POST' }),
  rejectReview: (id: string) => request(`/review-queue/${id}/reject`, { method: 'POST' }),
  modifyReview: (id: string, value: string) =>
    request(`/review-queue/${id}/modify`, { method: 'POST', body: JSON.stringify({ value }) }),

  uploadCsv: async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`${API_BASE_URL}/ingestion/csv`, { method: 'POST', body: form });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return res.json() as Promise<{ ingested: number }>;
  },

  ingestScraped: () => request('/ingestion/scraped', { method: 'POST', body: JSON.stringify({}) }),
};
