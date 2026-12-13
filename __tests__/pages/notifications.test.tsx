import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NotificationsManagementPage from '@/app/notifications/page';
import { systemService } from '@/services/system.service';
import type { NotificationCatalogItem, NotificationItem } from '@/types';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/services/system.service', () => ({
  systemService: {
    getNotifications: vi.fn(),
    getInternalNotificationLogs: vi.fn(),
    sendTestPush: vi.fn(),
    createNotification: vi.fn(),
    deleteNotification: vi.fn(),
    getNotificationCatalog: vi.fn(),
    updateNotificationTemplate: vi.fn(),
    resetNotificationTemplate: vi.fn(),
    testCatalogNotification: vi.fn(),
  },
}));

const CATALOG_ITEM_SAMPLE: NotificationCatalogItem = {
  key: 'LEARNING_SRS_REVIEW',
  name: 'Révisions espacées des cours (Apprendre)',
  description: 'Rappel SRS quotidien pour les notions à échéance.',
  category: 'culture',
  triggerType: 'CRON',
  triggerLabel: 'Cron quotidien · 18h30 EAT',
  channels: { push: true, inApp: true, email: false },
  defaultEnabled: true,
  defaultTitleMg: 'Famerenana lesona',
  defaultTitleFr: '{{dueCount}} révision(s) de cours prête(s)',
  defaultMessageMg: 'Tonga ny fotoana famerenana.',
  defaultMessageFr: 'Vous avez {{dueCount}} notion(s) à réviser.',
  defaultBadgeText: 'Fianarana',
  defaultTargetRoute: '/(screens)/apprendre/reviews',
  variables: ['dueCount'],
  enabled: true,
  titleMg: 'Famerenana lesona',
  titleFr: '{{dueCount}} révision(s) de cours prête(s)',
  messageMg: 'Tonga ny fotoana famerenana.',
  messageFr: 'Vous avez {{dueCount}} notion(s) à réviser.',
  badgeText: 'Fianarana',
  targetRoute: '/(screens)/apprendre/reviews',
  isCustomized: false,
  updatedAt: null,
};

const MANUAL_NOTIF: NotificationItem = {
  id: 'notif_manual_1',
  titleMg: 'Ohabolana anio',
  titleFr: 'Proverbe du jour',
  messageMg: 'Ny hevitra no mahery.',
  messageFr: 'La réflexion surpasse la force.',
  category: 'culture',
  badgeText: 'Ohabolana',
  badgeType: 'new',
  targetRoute: '/categoriesAllScreen/listItemAll',
  isBroadcast: true,
  userId: null,
  isRead: false,
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
};

const INTERNAL_NOTIF: NotificationItem = {
  id: 'notif_internal_1',
  titleMg: 'Nahazo mari-boninahitra ianao',
  titleFr: 'Badge débloqué : Mpamakafaka',
  messageMg: 'Arahabaina nahazo badge.',
  messageFr: 'Félicitations pour ce badge.',
  category: 'community',
  badgeText: 'Badge',
  badgeType: 'reward',
  targetRoute: '/(tabs)/profil',
  isBroadcast: false,
  userId: 'user_42',
  user: {
    id: 'user_42',
    name: 'Rasoa Kanto',
    email: 'rasoa@kanto.mg',
  },
  isRead: false,
  createdAt: '2026-12-11T09:15:00.000Z',
  updatedAt: '2026-12-11T09:15:00.000Z',
};

describe('app/notifications/page - Diffusions manuelles et Logs internes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(systemService.getNotifications).mockResolvedValue([
      MANUAL_NOTIF,
      // Garde défensive : même si une notification interne fuyait dans ce tableau, elle doit être filtrée
      INTERNAL_NOTIF,
    ]);
    vi.mocked(systemService.getInternalNotificationLogs).mockResolvedValue({
      data: [INTERNAL_NOTIF],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      summary: { totalInternal: 1, totalUnreadInternal: 1 },
    });
    vi.mocked(systemService.getNotificationCatalog).mockResolvedValue({
      items: [CATALOG_ITEM_SAMPLE],
      summary: {
        total: 1,
        enabledCount: 1,
        disabledCount: 0,
        customizedCount: 0,
        byTriggerType: { EVENT: 0, CRON: 1, SMART_LOCAL: 0 },
      },
    });
  });

  it('n’affiche que les notifications manuelles dans l’Historique des diffusions', async () => {
    renderWithProviders(<NotificationsManagementPage />);

    await waitFor(() => {
      expect(systemService.getNotifications).toHaveBeenCalledWith('manual');
      expect(screen.getAllByText('Ohabolana anio').length).toBeGreaterThan(0);
    });

    expect(screen.queryByText('Badge débloqué : Mpamakafaka')).not.toBeInTheDocument();
  });

  it('affiche les notifications internes dans l’onglet Logs app interne avec détail', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NotificationsManagementPage />);

    await waitFor(() => {
      expect(systemService.getInternalNotificationLogs).toHaveBeenCalled();
    });

    await user.click(screen.getByRole('tab', { name: /Logs app interne/i }));

    await waitFor(() => {
      expect(screen.getAllByText('Rasoa Kanto').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Badge débloqué : Mpamakafaka').length).toBeGreaterThan(0);
    });

    await user.click(screen.getByRole('button', { name: /Inspecter/i }));
    expect(screen.getByText('Détail de la notification interne')).toBeInTheDocument();
    expect(screen.getByText('Arahabaina nahazo badge.')).toBeInTheDocument();
    expect(screen.getAllByText('Félicitations pour ce badge.').length).toBeGreaterThanOrEqual(2);
  });

  it('demande confirmation avant de supprimer une diffusion manuelle', async () => {
    const user = userEvent.setup();
    vi.mocked(systemService.deleteNotification).mockResolvedValue(undefined);

    renderWithProviders(<NotificationsManagementPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Ohabolana anio').length).toBeGreaterThan(0);
    });

    const deleteButtons = screen.getAllByRole('button', { name: /Supprimer/i });
    await user.click(deleteButtons[0]);

    expect(screen.getByText('Supprimer cette diffusion ?')).toBeInTheDocument();
    const confirmButtons = screen.getAllByRole('button', { name: /^Supprimer$/i });
    await user.click(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() => {
      expect(systemService.deleteNotification).toHaveBeenCalledWith('notif_manual_1');
    });
  });

  it('affiche le catalogue des notifications et permet de basculer son état actif', async () => {
    const user = userEvent.setup();
    vi.mocked(systemService.updateNotificationTemplate).mockResolvedValue({
      ...CATALOG_ITEM_SAMPLE,
      enabled: false,
      isCustomized: true,
    });

    renderWithProviders(<NotificationsManagementPage />);

    await user.click(screen.getByRole('tab', { name: /Catalogue & Règles/i }));

    await waitFor(() => {
      expect(screen.getAllByText('Révisions espacées des cours (Apprendre)').length).toBeGreaterThan(0);
    });

    const toggleButtons = screen.getAllByRole('button', { name: /^Actif$/i });
    await user.click(toggleButtons[0]);

    await waitFor(() => {
      expect(systemService.updateNotificationTemplate).toHaveBeenCalledWith(
        'LEARNING_SRS_REVIEW',
        { enabled: false },
      );
    });
  });
});
