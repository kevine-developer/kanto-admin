import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminContributionsPage from '@/app/contributions/page';
import { contributionsService } from '@/services/contributions.service';
import type {
  ContributionItem,
  ContributionStats,
  ContentReport,
} from '@/types/contribution';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/services/contributions.service', () => ({
  contributionsService: {
    getPending: vi.fn(),
    getStats: vi.fn(),
    getReports: vi.fn(),
    validate: vi.fn(),
    resolveReport: vi.fn(),
    deleteContribution: vi.fn(),
    confirmDuplicate: vi.fn(),
    resolveDispute: vi.fn(),
    getAuditLogs: vi.fn(),
    purgeExpiredDuplicates: vi.fn(),
  },
}));

const MOCK_STATS: ContributionStats = {
  totalPending: 2,
  totalApproved: 18,
  totalRejected: 3,
  totalReportsPending: 1,
  approvedThisWeek: 5,
  weeklyTarget: 10,
};

const MOCK_CONTRIBUTIONS: ContributionItem[] = [
  {
    id: 'contrib-1',
    userId: 'u-1',
    userName: 'Soa',
    category: 'PROVERBE',
    title: 'Ny teny mamy',
    titleFr: 'Les douces paroles',
    content: 'Ny teny mamy mahafaka alahelo.',
    contentFr: 'Les paroles douces apaisent le chagrin.',
    status: 'PENDING_REVIEW',
    score: 4,
    upvotesCount: 5,
    downvotesCount: 1,
    duplicateScore: 0.72,
    duplicateTargetTitle: 'Teny mamy',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
];

const MOCK_REPORTS: ContentReport[] = [
  {
    id: 'rep-1',
    contentId: 'contrib-1',
    contentType: 'PROVERBE',
    reportedBy: 'u-2',
    reporterName: 'Tiana',
    reason: 'Orthographe',
    description: 'Faute mineure sur le second mot.',
    status: 'PENDING',
    createdAt: '2026-12-02T10:00:00.000Z',
  },
];

describe('AdminContributionsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(contributionsService.getPending).mockResolvedValue(MOCK_CONTRIBUTIONS);
    vi.mocked(contributionsService.getStats).mockResolvedValue(MOCK_STATS);
    vi.mocked(contributionsService.getReports).mockResolvedValue(MOCK_REPORTS);
    vi.mocked(contributionsService.validate).mockResolvedValue({
      ...MOCK_CONTRIBUTIONS[0],
      status: 'APPROVED',
    });
    vi.mocked(contributionsService.purgeExpiredDuplicates).mockResolvedValue({ count: 2 });
  });

  it('affiche les KPIs, la contribution et permet la validation via ConfirmModal', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminContributionsPage />);

    await waitFor(() => {
      expect(screen.getByText('Ny teny mamy')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^Valider$/i }));
    expect(screen.getByText(/Approuver la contribution/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Approuver et publier/i }));

    await waitFor(() => {
      expect(contributionsService.validate).toHaveBeenCalledWith('contrib-1', true);
    });
  });

  it('permet de purger les doublons expirés depuis l’onglet Doublons & Litiges', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminContributionsPage />);

    await waitFor(() => {
      expect(screen.getByText('Ny teny mamy')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: /Doublons & Litiges/i }));
    await user.click(
      screen.getByRole('button', { name: /Purger doublons expirés/i }),
    );
    await user.click(screen.getByRole('button', { name: /Purger maintenant/i }));

    await waitFor(() => {
      expect(contributionsService.purgeExpiredDuplicates).toHaveBeenCalledTimes(1);
    });
  });

  it('affiche un état d’erreur avec bouton Réessayer si toutes les requêtes échouent', async () => {
    vi.mocked(contributionsService.getPending).mockRejectedValue(new Error('Down'));
    vi.mocked(contributionsService.getStats).mockRejectedValue(new Error('Down'));
    vi.mocked(contributionsService.getReports).mockRejectedValue(new Error('Down'));

    renderWithProviders(<AdminContributionsPage />);

    await waitFor(() => {
      expect(screen.getByText(/Erreur de chargement/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Réessayer/i })).toBeInTheDocument();
  });
});
