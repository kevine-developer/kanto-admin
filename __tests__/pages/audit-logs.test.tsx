import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AuditLogsPage from '@/app/audit-logs/page';
import { systemService } from '@/services/system.service';
import type { AdminAuditLog } from '@/types';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/services/system.service', () => ({
  systemService: {
    getAuditLogs: vi.fn(),
  },
}));

const MOCK_LOGS: AdminAuditLog[] = [
  {
    id: 'audit-1',
    userId: 'admin-123456',
    userName: 'Kevine Admin',
    action: 'USER_BANNED',
    targetType: 'USER',
    targetId: 'user-99',
    targetLabel: 'spammer@kanto.mg',
    reason: 'Contenu inapproprié répété',
    details: { durationDays: 30 },
    ipAddress: '192.168.1.40',
    createdAt: '2026-12-11T10:00:00.000Z',
  },
  {
    id: 'audit-2',
    userId: 'admin-123456',
    userName: 'Kevine Admin',
    action: 'BETA_TESTER_REVEAL_EMAIL',
    targetType: 'BETA_TESTER',
    targetId: 'tester-42',
    targetLabel: 'r***@kanto.mg',
    reason: 'Support invitation Play Store',
    details: { maskedEmail: 'r***@kanto.mg' },
    ipAddress: '192.168.1.40',
    createdAt: '2026-12-11T09:00:00.000Z',
  },
];

describe('app/audit-logs/page - Journal d’Audit & Traçabilité', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(systemService.getAuditLogs).mockResolvedValue({
      data: MOCK_LOGS,
      meta: { total: 2, page: 1, limit: 25, totalPages: 1 },
    });
  });

  it('affiche les libellés français des vraies actions backend et ouvre la modale d’inspection', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AuditLogsPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Suspension de compte').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Démasquage e-mail bêta').length).toBeGreaterThan(0);
    });

    const inspectButtons = screen.getAllByRole('button', { name: /Inspecter/i });
    await user.click(inspectButtons[0]);

    expect(screen.getByText('Détail de l’entrée d’audit')).toBeInTheDocument();
    expect(screen.getByText(/192\.168\.1\.40/)).toBeInTheDocument();
    expect(screen.getByText(/"durationDays": 30/)).toBeInTheDocument();
  });

  it('filtre par ressource, type d’action et recherche serveur puis réinitialise', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AuditLogsPage />);

    await waitFor(() => {
      expect(systemService.getAuditLogs).toHaveBeenCalledTimes(1);
    });

    await user.selectOptions(screen.getByLabelText(/Filtrer par ressource/i), 'BETA_TESTER');
    await waitFor(() => {
      expect(systemService.getAuditLogs).toHaveBeenCalledWith(
        expect.objectContaining({ targetType: 'BETA_TESTER', page: 1 }),
      );
    });

    await user.selectOptions(
      screen.getByLabelText(/Filtrer par type d’action/i),
      'BETA_TESTER_REVEAL_EMAIL',
    );
    await waitFor(() => {
      expect(systemService.getAuditLogs).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'BETA_TESTER_REVEAL_EMAIL',
          targetType: 'BETA_TESTER',
        }),
      );
    });

    const searchInput = screen.getByLabelText(/Rechercher dans le journal d’audit/i);
    await user.type(searchInput, 'Play Store');

    await waitFor(() => {
      expect(systemService.getAuditLogs).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'Play Store' }),
      );
    });

    await user.click(screen.getByRole('button', { name: /Réinitialiser/i }));
    await waitFor(() => {
      expect(systemService.getAuditLogs).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          limit: 25,
          action: undefined,
          targetType: undefined,
          search: undefined,
        }),
      );
    });
  });
});
