import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BetaTestersPage from '@/app/beta-testers/page';
import { betaTestersService } from '@/services/beta-testers.service';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/services/beta-testers.service', () => ({
  betaTestersService: {
    getTesters: vi.fn(),
    getGroups: vi.fn(),
    getVersions: vi.fn(),
    getFeedbacks: vi.fn(),
    getTemplates: vi.fn(),
    getAutomationConfig: vi.fn(),
    revealEmail: vi.fn(),
    bulkAction: vi.fn(),
    sendAndroidInvite: vi.fn(),
    sendIosInvite: vi.fn(),
    updateStatus: vi.fn(),
    updateTester: vi.fn(),
    deleteTester: vi.fn(),
    createGroup: vi.fn(),
    updateGroup: vi.fn(),
    deleteGroup: vi.fn(),
    createVersion: vi.fn(),
    updateVersion: vi.fn(),
    deleteVersion: vi.fn(),
    notifyVersion: vi.fn(),
    updateFeedback: vi.fn(),
    deleteFeedback: vi.fn(),
    updateTemplate: vi.fn(),
    sendTestEmail: vi.fn(),
    updateAutomationConfig: vi.fn(),
    exportCsv: vi.fn(),
    exportEmails: vi.fn(),
  },
}));

const MOCK_GROUPS = [
  {
    id: 'grp_default',
    name: 'Cohorte Principale',
    description: 'Groupe initial',
    color: '#4A6741',
    targetPlatforms: ['ANDROID', 'IOS'],
    isDefault: true,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    _count: { testers: 1 },
  },
  {
    id: 'grp_vip',
    name: 'VIP Alpha',
    description: 'Testeurs prioritaires',
    color: '#C58B38',
    targetPlatforms: ['ANDROID'],
    isDefault: false,
    createdAt: '2026-10-02T10:00:00.000Z',
    updatedAt: '2026-10-02T10:00:00.000Z',
    _count: { testers: 0 },
  },
];

const MOCK_TESTER = {
  id: 'tester_1',
  email: 'r***@kanto.mg',
  maskedEmail: 'r***@kanto.mg',
  fullName: 'Rasoa Testeur',
  platforms: ['ANDROID'],
  status: 'PENDING' as const,
  androidStatus: 'PENDING',
  iosStatus: 'NOT_REQUIRED',
  confirmationStatus: 'INSCRIT',
  termsAccepted: true,
  groupId: 'grp_default',
  group: MOCK_GROUPS[0],
  androidInviteCount: 0,
  iosInviteCount: 0,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

describe('app/beta-testers/page - Programme Bêta Kanto MG', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(betaTestersService.getTesters).mockResolvedValue({
      data: [MOCK_TESTER],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
      stats: {
        total: 12,
        androidCount: 9,
        iosCount: 3,
        bothPlatformsCount: 1,
        pendingCount: 4,
        invitedCount: 6,
        activeCount: 5,
        unsubscribedCount: 1,
        feedbacksCount: 3,
        confirmedCount: 5,
        installedCount: 4,
      },
    });
    vi.mocked(betaTestersService.getGroups).mockResolvedValue(MOCK_GROUPS);
    vi.mocked(betaTestersService.getVersions).mockResolvedValue([
      {
        id: 'ver_1',
        version: '0.0.32',
        buildNumber: 48,
        platform: 'ALL',
        title: 'Correctifs audio',
        releaseNotes: 'Meilleure lecture.',
        status: 'ACTIVE',
        publishedAt: '2026-12-10T10:00:00.000Z',
        notifiedAt: null,
        createdAt: '2026-12-10T10:00:00.000Z',
        updatedAt: '2026-12-10T10:00:00.000Z',
      },
    ]);
    vi.mocked(betaTestersService.getTemplates).mockResolvedValue([
      {
        id: 'tpl_1',
        code: 'INVITATION_ANDROID',
        name: 'Invitation Google Play',
        subject: 'Votre accès Kanto Android',
        title: 'Bienvenue {{userName}}',
        contentHtml: '<p>Accès activé.</p>',
        buttonText: 'Rejoindre le test',
        buttonUrl: 'https://play.google.com/apps/testing/com.devengalere.kantomg',
        secondaryButtonText: 'Installer sur Play Store',
        secondaryButtonUrl: 'https://play.google.com/store/apps/details?id=com.devengalere.kantomg',
        isActive: true,
        createdAt: '2026-10-01T10:00:00.000Z',
        updatedAt: '2026-10-01T10:00:00.000Z',
      },
    ]);
    vi.mocked(betaTestersService.getAutomationConfig).mockResolvedValue({
      id: 'cfg_1',
      autoConfirmRegistration: true,
      autoInviteOnApproval: false,
      autoNotifyNewVersions: true,
      reminderIntervalDays: 3,
      feedbackRequestDays: 7,
      playStoreWebLink: 'https://play.google.com/apps/testing/com.devengalere.kantomg',
      playStoreAppLink: 'https://play.google.com/store/apps/details?id=com.devengalere.kantomg',
      supportEmail: 'support@kanto.mg',
      androidAvailability: 'BETA_OPEN',
      iosAvailability: 'BETA_OPEN',
    });
  });

  it('affiche les KPIs, démasque l’e-mail sur demande et affecte un participant à une cohorte', async () => {
    const user = userEvent.setup();
    vi.mocked(betaTestersService.revealEmail).mockResolvedValue({
      success: true,
      id: 'tester_1',
      email: 'rasoa@kanto.mg',
      maskedEmail: 'r***@kanto.mg',
    });
    vi.mocked(betaTestersService.bulkAction).mockResolvedValue({
      success: true,
      successCount: 1,
      failedCount: 0,
      message: 'Cohorte mise à jour',
    });

    renderWithProviders(<BetaTestersPage />);

    await waitFor(() => {
      expect(screen.getAllByText('r***@kanto.mg').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('9 Android · 3 iOS')).toBeInTheDocument();

    const revealButtons = screen.getAllByRole('button', { name: /Révéler l’adresse e-mail/i });
    await user.click(revealButtons[0]);

    await waitFor(() => {
      expect(betaTestersService.revealEmail).toHaveBeenCalledWith('tester_1');
      expect(screen.getAllByText('rasoa@kanto.mg').length).toBeGreaterThan(0);
    });

    const checkbox = screen.getByRole('checkbox', { name: /Sélectionner rasoa@kanto.mg/i });
    await user.click(checkbox);

    const groupSelect = screen.getByLabelText(/Cohorte cible pour affectation groupée/i);
    await user.selectOptions(groupSelect, 'grp_vip');
    await user.click(screen.getByRole('button', { name: /^Affecter$/i }));

    await waitFor(() => {
      expect(betaTestersService.bulkAction).toHaveBeenCalledWith({
        testerIds: ['tester_1'],
        action: 'ASSIGN_GROUP',
        targetGroupId: 'grp_vip',
        targetStatus: undefined,
      });
    });
  });

  it('confirme la notification d’une version via ConfirmModal', async () => {
    const user = userEvent.setup();
    vi.mocked(betaTestersService.notifyVersion).mockResolvedValue({
      success: true,
      notifiedCount: 5,
      message: '5 testeurs notifiés',
    });

    renderWithProviders(<BetaTestersPage />);

    await user.click(screen.getByRole('tab', { name: /^Versions$/i }));

    await waitFor(() => {
      expect(screen.getAllByText('v0.0.32').length).toBeGreaterThan(0);
    });

    const notifyButtons = screen.getAllByRole('button', { name: /^Notifier$/i });
    await user.click(notifyButtons[0]);

    expect(screen.getByText('Notifier les testeurs ?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Envoyer l’annonce/i }));

    await waitFor(() => {
      expect(betaTestersService.notifyVersion).toHaveBeenCalledWith('ver_1');
    });
  });

  it('permet de prévisualiser un modèle d’e-mail et d’enregistrer les automatisations', async () => {
    const user = userEvent.setup();
    vi.mocked(betaTestersService.updateAutomationConfig).mockResolvedValue({
      id: 'cfg_1',
      autoConfirmRegistration: true,
      autoInviteOnApproval: false,
      autoNotifyNewVersions: true,
      reminderIntervalDays: 5,
      feedbackRequestDays: 7,
      playStoreWebLink: 'https://play.google.com/apps/testing/com.devengalere.kantomg',
      playStoreAppLink: 'https://play.google.com/store/apps/details?id=com.devengalere.kantomg',
      supportEmail: 'support@kanto.mg',
      androidAvailability: 'BETA_OPEN',
      iosAvailability: 'BETA_OPEN',
    });

    renderWithProviders(<BetaTestersPage />);

    await user.click(screen.getByRole('tab', { name: /E-mails/i }));

    await waitFor(() => {
      expect(screen.getByText('Invitation Google Play')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Aperçu HTML/i }));
    const iframe = screen.getByTitle('Aperçu du modèle d’e-mail bêta');
    expect(iframe).toHaveAttribute('sandbox', '');

    await user.click(screen.getByRole('tab', { name: /Automatisations/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Relance invitation \(jours\)/i)).toHaveValue(3);
    });

    const reminderInput = screen.getByLabelText(/Relance invitation \(jours\)/i);
    await user.clear(reminderInput);
    await user.type(reminderInput, '5');
    await user.click(screen.getByRole('button', { name: /Enregistrer la configuration/i }));

    await waitFor(() => {
      expect(betaTestersService.updateAutomationConfig).toHaveBeenCalledWith(
        expect.objectContaining({ reminderIntervalDays: 5 }),
      );
    });
  });
});
