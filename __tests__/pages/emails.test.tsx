import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EmailsAdminPage from '@/app/emails/page';
import { emailsService, type EmailLogItem, type EmailStats } from '@/services/emails.service';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/services/emails.service', () => ({
  emailsService: {
    getEmails: vi.fn(),
    getEmailStats: vi.fn(),
    getEmailDetail: vi.fn(),
    retryEmail: vi.fn(),
    getSuppressions: vi.fn(),
    removeSuppression: vi.fn(),
  },
}));

const MOCK_STATS: EmailStats = {
  total: 15,
  statusCounts: {
    pending: 0,
    accepted: 2,
    sent: 1,
    delivered: 12,
    delayed: 0,
    bounced: 1,
    complained: 0,
    failed: 1,
  },
  suppressionsCount: 1,
  deliveryRate: 94,
  bounceRate: 6,
};

const MOCK_FAILED_EMAIL: EmailLogItem = {
  id: 'mail-1',
  resendId: 're_123456',
  idempotencyKey: 'idem-1',
  recipient: 'rasoa@kanto.mg',
  recipientName: 'Rasoa',
  from: 'noreply@kanto.mg',
  subject: 'Votre statut VIP est activé',
  templateType: 'VIP_GRANTED',
  status: 'FAILED',
  bounceType: null,
  bounceSubtype: null,
  errorReason: 'Timeout Resend',
  attempts: 1,
  lastAttemptAt: '2026-12-11T10:00:00.000Z',
  metadata: { tier: 'VIP' },
  events: [
    {
      type: 'email.failed',
      at: '2026-12-11T10:00:05.000Z',
      error: 'Timeout réseau',
    },
  ],
  createdAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T10:00:05.000Z',
};

describe('app/emails/page - E-mails Transactionnels', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(emailsService.getEmailStats).mockResolvedValue(MOCK_STATS);
    vi.mocked(emailsService.getEmails).mockResolvedValue({
      items: [MOCK_FAILED_EMAIL],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    vi.mocked(emailsService.getEmailDetail).mockResolvedValue(MOCK_FAILED_EMAIL);
    vi.mocked(emailsService.getSuppressions).mockResolvedValue({
      items: [
        {
          id: 'sup-1',
          email: 'bounce@kanto.mg',
          reason: 'BOUNCE_PERMANENT',
          details: '550 User unknown',
          createdAt: '2026-12-10T10:00:00.000Z',
          updatedAt: '2026-12-10T10:00:00.000Z',
        },
      ],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
  });

  it('affiche les KPIs de délivrabilité, les détails d’un e-mail et permet la relance', async () => {
    const user = userEvent.setup();
    vi.mocked(emailsService.retryEmail).mockResolvedValue({
      success: true,
      message: 'Relance programmée',
    });

    renderWithProviders(<EmailsAdminPage />);

    await waitFor(() => {
      expect(screen.getByText('94%')).toBeInTheDocument();
      expect(screen.getAllByText('rasoa@kanto.mg').length).toBeGreaterThan(0);
    });

    expect(screen.getAllByText('VIP — Attribution').length).toBeGreaterThanOrEqual(2);

    const detailButtons = screen.getAllByRole('button', { name: /^Détails$/i });
    await user.click(detailButtons[0]);

    await waitFor(() => {
      expect(emailsService.getEmailDetail).toHaveBeenCalledWith('mail-1');
      expect(screen.getByText('Détails du message transactionnel')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Relancer ce message/i }));

    await waitFor(() => {
      expect(emailsService.retryEmail).toHaveBeenCalledWith('mail-1');
    });
  });

  it('filtre par période et gère la réintégration d’une adresse exclue via ConfirmModal', async () => {
    const user = userEvent.setup();
    vi.mocked(emailsService.removeSuppression).mockResolvedValue({
      success: true,
      message: 'Réintégrée',
    });

    renderWithProviders(<EmailsAdminPage />);

    await waitFor(() => {
      expect(emailsService.getEmails).toHaveBeenCalled();
    });

    await user.selectOptions(screen.getByLabelText(/Filtrer par période/i), '7D');
    await waitFor(() => {
      expect(emailsService.getEmails).toHaveBeenLastCalledWith(
        expect.objectContaining({
          startDate: expect.any(String),
          endDate: expect.any(String),
        }),
      );
    });

    await user.click(screen.getByRole('tab', { name: /Liste d’exclusion/i }));

    await waitFor(() => {
      expect(screen.getAllByText('bounce@kanto.mg').length).toBeGreaterThan(0);
    });

    const reinstateButtons = screen.getAllByRole('button', { name: /^Réintégrer$/i });
    await user.click(reinstateButtons[0]);

    expect(screen.getByText('Réintégrer cette adresse e-mail ?')).toBeInTheDocument();

    const confirmButtons = screen.getAllByRole('button', { name: /^Réintégrer$/i });
    await user.click(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() => {
      expect(emailsService.removeSuppression).toHaveBeenCalledWith('bounce@kanto.mg');
    });
  });
});
