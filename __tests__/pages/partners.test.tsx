import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PartnersAdminPage from '@/app/partners/page';
import { partnersAdminService, type PartnerItem } from '@/services/partners.service';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/services/partners.service', () => ({
  partnersAdminService: {
    getPartners: vi.fn(),
    getPartnerDetails: vi.fn(),
    verifyPartner: vi.fn(),
  },
}));

const MOCK_PARTNER: PartnerItem = {
  id: 'part-1',
  name: 'Alliance Culturelle Mada',
  slug: 'alliance-mada',
  type: 'ASSOCIATION',
  status: 'PENDING_VERIFICATION',
  email: 'contact@alliance.mg',
  phone: '+261 34 00 000 00',
  description: 'Promotion du patrimoine littéraire malgache.',
  createdAt: '2026-11-15T10:00:00.000Z',
  _count: { events: 2, apiKeys: 1, marketingRequests: 1 },
};

describe('PartnersAdminPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(partnersAdminService.getPartners).mockResolvedValue({
      items: [MOCK_PARTNER],
      pagination: { total: 1, page: 1, limit: 15, totalPages: 1 },
    });
    vi.mocked(partnersAdminService.getPartnerDetails).mockResolvedValue(MOCK_PARTNER);
    vi.mocked(partnersAdminService.verifyPartner).mockResolvedValue({
      ...MOCK_PARTNER,
      status: 'VERIFIED',
    });
  });

  it('affiche les organisations et ouvre la fiche détaillée sur demande', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PartnersAdminPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Alliance Culturelle Mada').length).toBeGreaterThan(0);
    });

    expect(partnersAdminService.getPartners).toHaveBeenCalledTimes(1);

    const detailButtons = screen.getAllByRole('button', {
      name: /Consulter la fiche de Alliance Culturelle Mada/i,
    });
    await user.click(detailButtons[0]);

    await waitFor(() => {
      expect(
        screen.getByText(/Promotion du patrimoine littéraire malgache/i),
      ).toBeInTheDocument();
    });
    expect(partnersAdminService.getPartnerDetails).toHaveBeenCalledWith('part-1');
  });

  it('valide une organisation partenaire via la modale de modération', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PartnersAdminPage />);

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /^Valider$/i }).length).toBeGreaterThan(0);
    });

    await user.click(screen.getAllByRole('button', { name: /^Valider$/i })[0]);
    await user.click(screen.getByRole('button', { name: /Confirmer la validation/i }));

    await waitFor(() => {
      expect(partnersAdminService.verifyPartner).toHaveBeenCalledWith('part-1', {
        status: 'VERIFIED',
        rejectionReason: undefined,
      });
    });
  });
});
