import { fetchApi } from '@/lib/api-client';
import type {
  AtlasRegionItem,
  ContentLocale,
  HeritageCategoryItem,
  HeritageEntryAdminItem,
  HeritageOverviewResponse,
  HeritagePole,
  HeritageTranslationStatus,
  SourceItem,
} from '@/types/heritage-v2';

export const heritageV2Service = {
  async getOverview(): Promise<HeritageOverviewResponse> {
    return fetchApi<HeritageOverviewResponse>('/admin/heritage-v2/overview');
  },

  async getEntries(params: {
    pole?: HeritagePole | '';
    categoryId?: string;
    epistemicStatus?: string;
    q?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    items: HeritageEntryAdminItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const sp = new URLSearchParams();
    if (params.pole) sp.append('pole', params.pole);
    if (params.categoryId) sp.append('categoryId', params.categoryId);
    if (params.epistemicStatus) sp.append('epistemicStatus', params.epistemicStatus);
    if (params.q) sp.append('q', params.q);
    if (params.page) sp.append('page', String(params.page));
    if (params.limit) sp.append('limit', String(params.limit));
    return fetchApi(`/admin/heritage-v2/entries?${sp.toString()}`);
  },

  async getEntryById(id: string): Promise<HeritageEntryAdminItem> {
    return fetchApi(`/admin/heritage-v2/entries/${id}`);
  },

  async createEntry(payload: Record<string, unknown>): Promise<HeritageEntryAdminItem> {
    return fetchApi('/admin/heritage-v2/entries', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateEntry(
    id: string,
    payload: Record<string, unknown>,
  ): Promise<HeritageEntryAdminItem> {
    return fetchApi(`/admin/heritage-v2/entries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteEntry(id: string): Promise<{ success: boolean }> {
    return fetchApi(`/admin/heritage-v2/entries/${id}`, {
      method: 'DELETE',
    });
  },

  async upsertTranslation(
    entryId: string,
    locale: ContentLocale,
    payload: {
      title: string;
      subtitle?: string | null;
      summary: string;
      keyFacts?: string[];
      epistemicNote?: string | null;
      status?: HeritageTranslationStatus;
    },
  ) {
    return fetchApi(`/admin/heritage-v2/entries/${entryId}/translations/${locale}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async setTranslationStatus(
    entryId: string,
    locale: ContentLocale,
    status: HeritageTranslationStatus,
  ) {
    return fetchApi(
      `/admin/heritage-v2/entries/${entryId}/translations/${locale}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    );
  },

  async createCategory(payload: Partial<HeritageCategoryItem>) {
    return fetchApi<HeritageCategoryItem>('/admin/heritage-v2/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateCategory(id: string, payload: Partial<HeritageCategoryItem>) {
    return fetchApi<HeritageCategoryItem>(`/admin/heritage-v2/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteCategory(id: string) {
    return fetchApi(`/admin/heritage-v2/categories/${id}`, { method: 'DELETE' });
  },

  async getSources(q?: string): Promise<SourceItem[]> {
    const sp = q ? `?q=${encodeURIComponent(q)}` : '';
    return fetchApi<SourceItem[]>(`/admin/heritage-v2/sources${sp}`);
  },

  async createSource(payload: Partial<SourceItem>): Promise<SourceItem> {
    return fetchApi<SourceItem>('/admin/heritage-v2/sources', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateSource(id: string, payload: Partial<SourceItem>): Promise<SourceItem> {
    return fetchApi<SourceItem>(`/admin/heritage-v2/sources/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteSource(id: string) {
    return fetchApi(`/admin/heritage-v2/sources/${id}`, { method: 'DELETE' });
  },

  async linkEntrySource(
    entryId: string,
    sourceId: string,
    citationDetail?: string,
  ) {
    return fetchApi(`/admin/heritage-v2/entries/${entryId}/sources`, {
      method: 'POST',
      body: JSON.stringify({ sourceId, citationDetail }),
    });
  },

  async unlinkEntrySource(entryId: string, sourceId: string) {
    return fetchApi(`/admin/heritage-v2/entries/${entryId}/sources/${sourceId}`, {
      method: 'DELETE',
    });
  },

  async getRegions(): Promise<{ regions: AtlasRegionItem[] }> {
    return fetchApi('/heritage-v2/regions');
  },
};
