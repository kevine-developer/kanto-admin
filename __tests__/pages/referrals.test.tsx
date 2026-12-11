import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReferralsAdminPage from '@/app/referrals/page';
import {
  adminReferralService,
  type ReferralAdminOverview,
  type AdminReferralItem,
} from '@/services/referral.service';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/services/referral.service', () => ({
  adminReferralService: {
    getOverview: vi.fn(),
    getList: vi.fn(),
    getConfig: vi.fn(),
    updateConfig: vi.fn(),
  },
}));

const MOCK_OVERVIEW: ReferralAdminOverview = {
  config: {
    id: 'cfg-1',
    isEnabled: true,
    referrerXp: 250,
    referrerCoins: 50,
    refereeXp: 100,
    refereeCoins: 20,
    maxRewardsPerReferrer: 20,
    requireFirstActivity: true,
    welcomeMessageFr: 'Bienvenue !',
    welcomeMessageMg: 'Tonga soa !',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  },
  metrics: {
    totalCodes: 30,
    totalClicks: 140,
    totalReferrals: 22,
    pendingCount: 4,
    completedCount: 18,
    rejectedCount: 0,
    conversionRate: 15.7,
    totalXpDistributed: 6300,
    totalCoinsDistributed: 1260,
  },
};

const MOCK_REFERRALS: AdminReferralItem[] = [
  {
    id: 'ref-1',
    code: 'KANTO-MADA',
    status: 'COMPLETED',
    referrerId: 'u-1',
    refereeId: 'u-2',
    referrerXpAwarded: 250,
    referrerCoinsAwarded: 50,
    refereeXpAwarded: 100,
    refereeCoinsAwarded: 20,
    completedAt: '2026-12-03T12:00:00.000Z',
    createdAt: '2026-12-02T10:00:00.000Z',
    referrer: { id: 'u-1', name: 'Miora', email: 'miora@kanto.mg', username: 'miora' },
    referee: { id: 'u-2', name: 'Lova', email: 'lova@kanto.mg', username: 'lova' },
  },
];

describe('ReferralsAdminPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(adminReferralService.getOverview).mockResolvedValue(MOCK_OVERVIEW);
    vi.mocked(adminReferralService.getList).mockResolvedValue({
      items: MOCK_REFERRALS,
      pagination: { total: 1, page: 1, limit: 15, totalPages: 1 },
    });
    vi.mocked(adminReferralService.updateConfig).mockResolvedValue({
      ...MOCK_OVERVIEW.config,
      referrerXp: 300,
    });
  });

  it('charge l’aperçu et la liste sans doublon et traduit les statuts en français', async () => {
    renderWithProviders(<ReferralsAdminPage />);

    await waitFor(() => {
      expect(screen.getAllByText('KANTO-MADA').length).toBeGreaterThan(0);
    });

    expect(screen.getAllByText('Validé').length).toBeGreaterThan(0);
    expect(adminReferralService.getOverview).toHaveBeenCalledTimes(1);
    expect(adminReferralService.getList).toHaveBeenCalledTimes(1);
  });

  it('enregistre la configuration depuis l’onglet Configuration & Récompenses', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ReferralsAdminPage />);

    await waitFor(() => {
      expect(screen.getAllByText('KANTO-MADA').length).toBeGreaterThan(0);
    });

    await user.click(screen.getByRole('tab', { name: /Configuration & Récompenses/i }));
    const xpInput = screen.getByLabelText(/XP attribués au parrain/i);
    await user.clear(xpInput);
    await user.type(xpInput, '300');
    await user.click(
      screen.getByRole('button', { name: /Enregistrer la configuration/i }),
    );

    await waitFor(() => {
      expect(adminReferralService.updateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          referrerXp: 300,
          welcomeMessageFr: 'Bienvenue !',
        }),
      );
    });
  });
});
