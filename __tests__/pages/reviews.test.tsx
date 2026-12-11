import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminReviewsPage from '@/app/reviews/page';
import { adminReviewsService, type AdminReviewItem } from '@/services/reviews.service';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/services/reviews.service', () => ({
  adminReviewsService: {
    getReviews: vi.fn(),
    moderateReview: vi.fn(),
    batchModerateReviews: vi.fn(),
  },
}));

const MOCK_REVIEW: AdminReviewItem = {
  id: 'rev-1',
  rating: 5,
  comment: 'Application remarquable pour redécouvrir nos proverbes.',
  user: {
    id: 'u-1',
    name: 'Hery',
    email: 'hery@kanto.mg',
  },
  isPublicationAuthorized: true,
  publicDisplayNameType: 'FIRSTNAME',
  publicDisplayName: 'Hery',
  moderationStatus: 'PENDING',
  createdAt: '2026-12-05T10:00:00.000Z',
  updatedAt: '2026-12-05T10:00:00.000Z',
};

describe('AdminReviewsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(adminReviewsService.getReviews).mockResolvedValue({
      data: [MOCK_REVIEW],
      summary: { approvedCount: 4, pendingCount: 1 },
      pagination: { page: 1, limit: 15, total: 1, totalPages: 1 },
    });
    vi.mocked(adminReviewsService.batchModerateReviews).mockResolvedValue({
      success: true,
      updatedCount: 1,
      status: 'APPROVED',
      replacedReviewIds: [],
    });
    vi.mocked(adminReviewsService.moderateReview).mockResolvedValue({
      success: true,
      id: 'rev-1',
      moderationStatus: 'REJECTED',
      replacedReviewIds: [],
    });
  });

  it('charge la liste une seule fois et publie la sélection groupée sur app-kanto', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminReviewsPage />);

    await waitFor(() => {
      expect(
        screen.getByText(/Application remarquable pour redécouvrir nos proverbes/i),
      ).toBeInTheDocument();
    });

    expect(adminReviewsService.getReviews).toHaveBeenCalledTimes(1);

    await user.click(screen.getByLabelText(/Sélectionner l’avis de Hery/i));
    await user.click(
      screen.getByRole('button', { name: /Afficher sur app-kanto \(1\)/i }),
    );

    await waitFor(() => {
      expect(adminReviewsService.batchModerateReviews).toHaveBeenCalledWith(
        ['rev-1'],
        'APPROVED',
      );
    });
  });

  it('ouvre la modale partagée de refus et transmet la note interne', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminReviewsPage />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Refuser$/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^Refuser$/i }));
    await user.type(
      screen.getByLabelText(/Motif ou note interne/i),
      'Doublon de témoignage',
    );
    await user.click(screen.getByRole('button', { name: /Confirmer la décision/i }));

    await waitFor(() => {
      expect(adminReviewsService.moderateReview).toHaveBeenCalledWith(
        'rev-1',
        'REJECTED',
        'Doublon de témoignage',
      );
    });
  });
});
