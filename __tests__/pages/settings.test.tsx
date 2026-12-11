import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SettingsPage from '@/app/settings/page';
import { systemService } from '@/services/system.service';
import { marketingBannersService } from '@/services/marketing-banners.service';
import { fetchApi } from '@/lib/api-client';
import * as authClientModule from '@/lib/auth-client';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/services/system.service', () => ({
  systemService: {
    getAppLanguages: vi.fn(),
    updateAppLanguages: vi.fn(),
    sendTestEmail: vi.fn(),
    previewEmail: vi.fn(),
  },
}));

vi.mock('@/services/marketing-banners.service', () => ({
  marketingBannersService: {
    getAiStatus: vi.fn(),
    updateAiStatus: vi.fn(),
  },
}));

vi.mock('@/lib/api-client', () => ({
  fetchApi: vi.fn(),
}));

vi.mock('@/lib/auth-client', () => ({
  useSession: vi.fn(),
  signOut: vi.fn(),
  authClient: {
    changePassword: vi.fn(),
  },
}));

describe('app/settings/page - Interface des paramètres', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    vi.mocked(authClientModule.useSession).mockReturnValue({
      data: {
        user: {
          id: 'admin-1',
          name: 'Kevine Admin',
          email: 'admin@kanto.mg',
          role: 'ADMIN',
        },
      },
      isPending: false,
      error: null,
    } as unknown as ReturnType<typeof authClientModule.useSession>);

    vi.mocked(systemService.getAppLanguages).mockResolvedValue({
      enabledUiLocales: ['fr', 'mg'],
      defaultUiLocale: 'fr',
      fr: true,
      mg: true,
      activeLanguages: ['fr', 'mg'],
      defaultLanguage: 'fr',
    });

    vi.mocked(marketingBannersService.getAiStatus).mockResolvedValue({
      enabled: false,
      description: 'Désactivée par défaut',
    });
  });

  it('affiche les préférences d’affichage et les langues UI et protège la dernière langue active', async () => {
    const user = userEvent.setup();
    vi.mocked(systemService.getAppLanguages).mockResolvedValue({
      enabledUiLocales: ['fr'],
      defaultUiLocale: 'fr',
      fr: true,
      mg: false,
      activeLanguages: ['fr'],
      defaultLanguage: 'fr',
    });

    renderWithProviders(<SettingsPage />);

    expect(screen.getByRole('heading', { name: /Thème d’interface/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sombre/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '115%' })).toBeInTheDocument();

    await waitFor(() => {
      const frSwitch = screen.getByRole('switch', { name: /Français/i });
      expect(frSwitch).toHaveAttribute('aria-checked', 'true');
    });

    await user.click(screen.getByRole('button', { name: /Sombre/i }));
    expect(screen.getByRole('button', { name: /Sombre/i })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('switch', { name: /Français/i }));
    expect(systemService.updateAppLanguages).not.toHaveBeenCalled();
    expect(
      screen.getByText(/au moins une langue d'interface doit rester active/i),
    ).toBeInTheDocument();
  });

  it('gère la visibilité et la soumission du changement de mot de passe', async () => {
    const user = userEvent.setup();
    vi.mocked(authClientModule.authClient.changePassword).mockResolvedValue({
      data: { status: true },
      error: null,
    } as unknown as Awaited<ReturnType<typeof authClientModule.authClient.changePassword>>);

    renderWithProviders(<SettingsPage />);

    await user.click(screen.getByRole('tab', { name: /Compte & Sécurité/i }));

    expect(screen.getByText('Kevine Admin')).toBeInTheDocument();
    expect(screen.getByText('admin@kanto.mg')).toBeInTheDocument();

    const currentInput = screen.getByLabelText(/^Mot de passe actuel$/i);
    expect(currentInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /Afficher le mot de passe actuel/i }));
    expect(currentInput).toHaveAttribute('type', 'text');

    await user.type(currentInput, 'OldPass123!');
    await user.type(screen.getByLabelText(/^Nouveau mot de passe$/i), 'NewPass123!');
    await user.type(screen.getByLabelText(/^Confirmation$/i), 'NewPass123!');

    await user.click(screen.getByRole('button', { name: /Enregistrer le mot de passe/i }));

    await waitFor(() => {
      expect(authClientModule.authClient.changePassword).toHaveBeenCalledWith({
        currentPassword: 'OldPass123!',
        newPassword: 'NewPass123!',
        revokeOtherSessions: true,
      });
    });
  });

  it('exécute le diagnostic API, bascule l’IA bannières et ouvre l’aperçu e-mail', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchApi).mockResolvedValue({ data: [] });
    vi.mocked(marketingBannersService.updateAiStatus).mockResolvedValue({
      enabled: true,
      description: 'Active toutes les 48 h',
    });
    vi.mocked(systemService.previewEmail).mockResolvedValue({
      success: true,
      template: 'beta_invitation',
      subject: 'Invitation bêta Kanto MG',
      html: '<html><body><p>Aperçu test</p></body></html>',
      text: 'Aperçu test',
    });

    renderWithProviders(<SettingsPage />);

    await user.click(screen.getByRole('tab', { name: /Services & E-mails/i }));

    await waitFor(() => {
      expect(marketingBannersService.getAiStatus).toHaveBeenCalled();
    });

    await user.click(screen.getByRole('button', { name: /Lancer un ping/i }));
    await waitFor(() => {
      expect(fetchApi).toHaveBeenCalledWith('/contes?limit=1');
    });

    await user.click(screen.getByRole('button', { name: /^Activer$/i }));
    await waitFor(() => {
      expect(marketingBannersService.updateAiStatus).toHaveBeenCalledWith(true);
    });

    await user.click(screen.getByRole('button', { name: /Aperçu HTML/i }));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Invitation bêta Kanto MG')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Fermer l’aperçu/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
