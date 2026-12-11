import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PartnerEventsAdminPage from '@/app/partner-events/page';
import {
  partnersAdminService,
  type PartnerEventItem,
} from '@/services/partners.service';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/services/partners.service', () => ({
  partnersAdminService: {
    getPartnerEvents: vi.fn(),
    reviewPartnerEvent: vi.fn(),
  },
}));

const MOCK_EVENT: PartnerEventItem = {
  id: 'pevt-1',
  slug: 'soiree-hiragasy',
  titleFr: 'Soirée Hiragasy',
  titleMg: 'Alina Hiragasy',
  descriptionFr: 'Spectacle traditionnel d’art oratoire et musical.',
  category: 'CULTURE',
  status: 'PUBLISHED',
  moderationStatus: 'PENDING_REVIEW',
  startDate: '2026-12-20T18:00:00.000Z',
  endDate: '2026-12-20T22:00:00.000Z',
  currentParticipantsCount: 35,
  maxParticipants: 100,
  partner: {
    id: 'part-1',
    name: 'Fikambanana Vakoka',
    slug: 'vakoka',
    type: 'ASSOCIATION',
    status: 'VERIFIED',
  },
};

describe('PartnerEventsAdminPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(partnersAdminService.getPartnerEvents).mockResolvedValue({
      items: [MOCK_EVENT],
      pagination: { total: 1, page: 1, limit: 15, totalPages: 1 },
    });
    vi.mocked(partnersAdminService.reviewPartnerEvent).mockResolvedValue({
      ...MOCK_EVENT,
      moderationStatus: 'APPROVED',
    });
  });

  it('affiche les événements partenaires sans emoji et approuve via la modale', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PartnerEventsAdminPage />);

    await waitFor(() => {
      expect(screen.getByText('Soirée Hiragasy')).toBeInTheDocument();
    });

    expect(screen.getByText('Alina Hiragasy')).toBeInTheDocument();
    expect(screen.queryByText(/🇲🇬/)).not.toBeInTheDocument();
    expect(partnersAdminService.getPartnerEvents).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /^Approuver$/i }));
    await user.click(
      screen.getByRole('button', { name: /Confirmer la publication/i }),
    );

    await waitFor(() => {
      expect(partnersAdminService.reviewPartnerEvent).toHaveBeenCalledWith('pevt-1', {
        decision: 'APPROVED',
        rejectionReason: undefined,
      });
    });
  });

  it('exige un motif lors du refus d’un événement partenaire', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PartnerEventsAdminPage />);

    await waitFor(() => {
      expect(screen.getByText('Soirée Hiragasy')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^Refuser$/i }));
    await user.type(
      screen.getByLabelText(/Motif du refus/i),
      'Lieu non précisé dans la description.',
    );
    await user.click(screen.getByRole('button', { name: /Confirmer le refus/i }));

    await waitFor(() => {
      expect(partnersAdminService.reviewPartnerEvent).toHaveBeenCalledWith('pevt-1', {
        decision: 'REJECTED',
        rejectionReason: 'Lieu non précisé dans la description.',
      });
    });
  });
});
