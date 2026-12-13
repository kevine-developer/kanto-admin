import { fetchApi } from '@/lib/api-client';
import {
  NotificationItem,
  NotificationCatalogItem,
  NotificationCatalogResponse,
  InternalNotificationLogsResponse,
  UserAccount,
  UserDetails,
  UserRole,
  SubscriptionTier,
  DashboardMetrics,
  AdminAuditLog,
} from '@/types';

export interface InfoBannerPlacementItem {
  key: string;
  group: 'heritage' | 'courses';
  variant: 'heritage' | 'courses';
  labelFr: string;
  labelMg: string;
  screenFr: string;
  defaultEnabled: boolean;
  enabled: boolean;
}

export interface InfoBannerConfig {
  globalEnabled: boolean;
  placements: Record<string, boolean>;
  items: InfoBannerPlacementItem[];
  activeCount: number;
  totalCount: number;
}

export interface UpdateInfoBannerConfigInput {
  globalEnabled?: boolean;
  placements?: Record<string, boolean>;
}

export const systemService = {
  // ─── Notifications ─────────────────────────────────────────────────────────
  async getNotifications(scope?: 'all' | 'manual' | 'internal'): Promise<NotificationItem[]> {
    const qs = scope && scope !== 'all' ? `?scope=${scope}` : '';
    const res = await fetchApi<NotificationItem[]>(`/admin/notifications${qs}`);
    return res || [];
  },

  async getInternalNotificationLogs(params?: {
    page?: number;
    limit?: number;
    category?: string;
    search?: string;
  }): Promise<InternalNotificationLogsResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.category && params.category !== 'ALL') query.set('category', params.category);
    if (params?.search?.trim()) query.set('search', params.search.trim());
    const qs = query.toString();
    return fetchApi<InternalNotificationLogsResponse>(
      `/admin/notifications/internal-logs${qs ? `?${qs}` : ''}`,
    );
  },

  async sendTestPush(targetToken?: string): Promise<{ success: boolean; message: string }> {
    return fetchApi<{ success: boolean; message: string }>('/admin/notifications/test-push', {
      method: 'POST',
      body: JSON.stringify(targetToken ? { targetToken } : {}),
    });
  },

  async createNotification(data: Partial<NotificationItem>): Promise<NotificationItem> {
    return fetchApi<NotificationItem>('/admin/notifications', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async deleteNotification(id: string): Promise<void> {
    await fetchApi(`/admin/notifications/${id}`, { method: 'DELETE' });
  },

  async getNotificationCatalog(): Promise<NotificationCatalogResponse> {
    return fetchApi<NotificationCatalogResponse>('/admin/notifications/catalog');
  },

  async updateNotificationTemplate(
    key: string,
    payload: {
      enabled?: boolean;
      titleMg?: string;
      titleFr?: string;
      messageMg?: string;
      messageFr?: string;
      badgeText?: string;
      targetRoute?: string;
    },
  ): Promise<NotificationCatalogItem> {
    return fetchApi<NotificationCatalogItem>(
      `/admin/notifications/catalog/${encodeURIComponent(key)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },

  async resetNotificationTemplate(key: string): Promise<NotificationCatalogItem> {
    return fetchApi<NotificationCatalogItem>(
      `/admin/notifications/catalog/${encodeURIComponent(key)}/reset`,
      {
        method: 'POST',
      },
    );
  },

  async testCatalogNotification(
    key: string,
    targetToken?: string,
  ): Promise<{ success: boolean; sentCount: number; message: string }> {
    return fetchApi<{ success: boolean; sentCount: number; message: string }>(
      `/admin/notifications/catalog/${encodeURIComponent(key)}/test-push`,
      {
        method: 'POST',
        body: JSON.stringify(targetToken ? { targetToken } : {}),
      },
    );
  },

  // ─── Utilisateurs ───────────────────────────────────────────────────────────
  async getUsers(params?: {
    page?: number;
    limit?: number;
    search?: string;
    role?: string;
    status?: string;
    tier?: string;
  }): Promise<{
    data: UserAccount[];
    meta?: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', params.page.toString());
    if (params?.limit) query.set('limit', params.limit.toString());
    if (params?.search) query.set('search', params.search);
    if (params?.role && params.role !== 'ALL') query.set('role', params.role);
    if (params?.status && params.status !== 'ALL') query.set('status', params.status);
    if (params?.tier && params.tier !== 'ALL') query.set('tier', params.tier);

    const qs = query.toString();
    const res = await fetchApi<{
      data: UserAccount[];
      meta?: { total: number; page: number; limit: number; totalPages: number };
    }>(`/admin/users${qs ? `?${qs}` : ''}`);

    return {
      data: res.data || [],
      meta: res.meta,
    };
  },

  async getUserDetails(id: string): Promise<UserDetails> {
    return fetchApi<UserDetails>(`/admin/users/${id}`);
  },

  async updateUserRole(id: string, role: UserRole): Promise<void> {
    await fetchApi(`/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  async updateUserTier(
    id: string,
    tier: SubscriptionTier,
    durationDays?: number,
    reason?: string,
  ): Promise<{ success: boolean; message: string; user: UserAccount }> {
    return fetchApi<{ success: boolean; message: string; user: UserAccount }>(
      `/admin/users/${id}/tier`,
      {
        method: 'PATCH',
        body: JSON.stringify({ tier, durationDays, reason }),
      },
    );
  },


  async banUser(
    id: string,
    reason: string,
    expiresAt?: string | null,
  ): Promise<{ success: boolean; message: string }> {
    return fetchApi<{ success: boolean; message: string }>(`/admin/users/${id}/ban`, {
      method: 'PATCH',
      body: JSON.stringify({ reason, expiresAt }),
    });
  },

  async unbanUser(id: string): Promise<{ success: boolean; message: string }> {
    return fetchApi<{ success: boolean; message: string }>(`/admin/users/${id}/unban`, {
      method: 'PATCH',
    });
  },

  async deleteUser(id: string): Promise<{ success: boolean; message: string }> {
    return fetchApi<{ success: boolean; message: string }>(`/admin/users/${id}`, {
      method: 'DELETE',
    });
  },

  async resetUserPassword(id: string): Promise<{ success: boolean; message: string }> {
    return fetchApi<{ success: boolean; message: string }>(
      `/admin/users/${id}/reset-password`,
      { method: 'POST' }
    );
  },

  // ─── Tableau de bord & Audit ────────────────────────────────────────────────
  async getDashboardMetrics(period = '7d'): Promise<DashboardMetrics> {
    return fetchApi<DashboardMetrics>(`/admin/stats/dashboard?period=${period}`);
  },

  async getAuditLogs(params?: {
    page?: number;
    limit?: number;
    action?: string;
    targetType?: string;
    userId?: string;
    search?: string;
  }): Promise<{
    data: AdminAuditLog[];
    meta?: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', params.page.toString());
    if (params?.limit) query.set('limit', params.limit.toString());
    if (params?.action) query.set('action', params.action);
    if (params?.targetType) query.set('targetType', params.targetType);
    if (params?.userId) query.set('userId', params.userId);
    if (params?.search?.trim()) query.set('search', params.search.trim());

    const qs = query.toString();
    return fetchApi<{
      data: AdminAuditLog[];
      meta?: { total: number; page: number; limit: number; totalPages: number };
    }>(`/admin/audit-logs${qs ? `?${qs}` : ''}`);
  },

  // ─── Diagnostic & Test Email ────────────────────────────────────────────────
  async sendTestEmail(
    to: string,
    template = 'system',
  ): Promise<{ success: boolean; message: string }> {
    return fetchApi('/admin/system/test-email', {
      method: 'POST',
      body: JSON.stringify({ to, template }),
    });
  },

  async previewEmail(
    to?: string,
    template = 'system',
  ): Promise<{
    success: boolean;
    template: string;
    subject: string;
    html: string;
    text: string;
  }> {
    return fetchApi('/admin/system/preview-email', {
      method: 'POST',
      body: JSON.stringify({ to, template }),
    });
  },
  // ─── Langues de l'interface mobile (UI uniquement) ──────────────────────────
  async getAppLanguages(): Promise<{
    enabledUiLocales: ('fr' | 'mg')[];
    defaultUiLocale: 'fr' | 'mg';
    fr: boolean;
    mg: boolean;
    activeLanguages: ('fr' | 'mg')[];
    defaultLanguage: 'fr' | 'mg';
  }> {
    return fetchApi('/admin/system/languages');
  },

  async updateAppLanguages(data: {
    enabledUiLocales?: ('fr' | 'mg')[];
    defaultUiLocale?: 'fr' | 'mg';
    fr?: boolean;
    mg?: boolean;
  }): Promise<{
    enabledUiLocales: ('fr' | 'mg')[];
    defaultUiLocale: 'fr' | 'mg';
    fr: boolean;
    mg: boolean;
    activeLanguages: ('fr' | 'mg')[];
    defaultLanguage: 'fr' | 'mg';
  }> {
    return fetchApi('/admin/system/languages', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // ─── Bandeaux d'information (global et par emplacement) ─────────────────────
  async getInfoBannerConfig(): Promise<InfoBannerConfig> {
    return fetchApi<InfoBannerConfig>('/admin/system/info-banners');
  },

  async updateInfoBannerConfig(
    data: UpdateInfoBannerConfigInput,
  ): Promise<InfoBannerConfig> {
    return fetchApi<InfoBannerConfig>('/admin/system/info-banners', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
};
