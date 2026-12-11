import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MarketingRequestsAdminPage from '@/app/marketing-requests/page';
import {
  partnersAdminService,
  type MarketingRequestItem,
} from '@/services/partners.service';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/services/partners.service', () => ({
  partnersAdminService: {
    getMarketingRequests: vi.fn(),
    getMarketingRequestDetails: vi.fn(),
    reviewMarketingRequest: vi.fn(),
    sendMarketingMessage: vi.fn(),
  },
}));

const MOCK_REQUEST: MarketingRequestItem = {
  id: 'mreq-1',
  status: 'SUBMITTED',
  requestedStartDate: '2026-12-18T00:00:00.000Z',
  requestedEndDate: '2026-12-25T00:00:00.000Z',
  campaignGoals: 'Promouvoir le festival annuel auprès des jeunes.',
  targetAudience: 'Étudiants Antananarivo',
  proposedBudget: 450000,
  currency: 'MGA',
  impressionsCount: 1000,
  clicksCount: 50,
  conversionsCount: 12,
  messages: [],
  partner: {
    id: 'part-1',
    name: 'Festival Kultura',
    slug: 'kultura',
    email: 'promo@kultura.mg',
    type: 'ASSOCIATION',
  },
  event: {
    id: 'evt-1',
    titleFr: 'Festival Kultura 2026',
    titleMg: 'Kultura 2026',
    slug: 'festival-kultura',
  },
  placements: [
    {
      placement: {
        id: 'pl-1',
        code: 'HOME_HERO',
        nameFr: 'Bannière Accueil',
      },
    },
  ],
  createdAt: '2026-12-10T09:00:00.000Z',
};

describe('MarketingRequestsAdminPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(partnersAdminService.getMarketingRequests).mockResolvedValue({
      items: [MOCK_REQUEST],
      pagination: { total: 1, page: 1, limit: 15, totalPages: 1 },
    });
    vi.mocked(partnersAdminService.getMarketingRequestDetails).mockResolvedValue(MOCK_REQUEST);
    vi.mocked(partnersAdminService.reviewMarketingRequest).mockResolvedValue({
      ...MOCK_REQUEST,
      status: 'SCHEDULED',
    });
    vi.mocked(partnersAdminService.sendMarketingMessage).mockResolvedValue({
      success: true,
      message: {},
    });
  });

  it('affiche les demandes avec statut en français, ouvre les détails et programme via la modale', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MarketingRequestsAdminPage />);

    await waitFor(() => {
      expect(screen.getByText('Festival Kultura')).toBeInTheDocument();
    });

    expect(screen.getByText('Soumise')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Festival Kultura/i }));

    await waitFor(() => {
      expect(screen.getByText(/Bannière Accueil/i)).toBeInTheDocument();
      expect(screen.getByText('5.0%')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^Programmer$/i }));
    await user.type(
      screen.getByLabelText(/Note \/ retour à l’organisateur/i),
      'Créneau validé pour la semaine du festival.',
    );
    await user.click(screen.getByRole('button', { name: /Confirmer la décision/i }));

    await waitFor(() => {
      expect(partnersAdminService.reviewMarketingRequest).toHaveBeenCalledWith(
        'mreq-1',
        expect.objectContaining({
          status: 'SCHEDULED',
          actualStartDate: '2026-12-18',
          actualEndDate: '2026-12-25',
          adminFeedback: 'Créneau validé pour la semaine du festival.',
        }),
      );
    });
  });

  it('envoie un message dans le fil de négociation', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MarketingRequestsAdminPage />);

    await waitFor(() => {
      expect(screen.getByText('Festival Kultura')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Festival Kultura/i }));
    await user.type(
      screen.getByLabelText(/Message à l’organisateur/i),
      'Pouvez-vous confirmer le visuel HD ?',
    );
    await user.click(screen.getByRole('button', { name: /Envoyer le message/i }));

    await waitFor(() => {
      expect(partnersAdminService.sendMarketingMessage).toHaveBeenCalledWith(
        'mreq-1',
        'Pouvez-vous confirmer le visuel HD ?',
      );
    });
  });
});
