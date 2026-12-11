import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InfoBannersAdminPage from '@/app/info-banners/page';
import { systemService, type InfoBannerConfig } from '@/services/system.service';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/services/system.service', () => ({
  systemService: {
    getInfoBannerConfig: vi.fn(),
    updateInfoBannerConfig: vi.fn(),
  },
}));

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

const BASE_CONFIG: InfoBannerConfig = {
  globalEnabled: true,
  placements: {
    proverbe: true,
    conte: true,
    'courses:catalog': true,
  },
  items: [
    {
      key: 'proverbe',
      group: 'heritage',
      variant: 'heritage',
      labelFr: 'Proverbes & Sagesses',
      labelMg: 'Ohabolana',
      screenFr: 'Liste des proverbes',
      defaultEnabled: true,
      enabled: true,
    },
    {
      key: 'conte',
      group: 'heritage',
      variant: 'heritage',
      labelFr: 'Contes & Légendes',
      labelMg: 'Angano sy Tantara',
      screenFr: 'Liste des contes',
      defaultEnabled: true,
      enabled: true,
    },
    {
      key: 'courses:catalog',
      group: 'courses',
      variant: 'courses',
      labelFr: 'Catalogue des cours',
      labelMg: 'Ireo lalam-pianarana',
      screenFr: 'Onglet Apprendre (Catalogue)',
      defaultEnabled: true,
      enabled: true,
    },
  ],
  activeCount: 3,
  totalCount: 3,
};

describe('app/info-banners/page - Gestion des bandeaux d’information', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(systemService.getInfoBannerConfig).mockResolvedValue(BASE_CONFIG);
  });

  it('affiche le switch global et la liste des emplacements', async () => {
    renderWithProviders(<InfoBannersAdminPage />);

    await waitFor(() => {
      expect(screen.getByText('Proverbes & Sagesses')).toBeInTheDocument();
      expect(screen.getByText('Contes & Légendes')).toBeInTheDocument();
      expect(screen.getByText('Catalogue des cours')).toBeInTheDocument();
    });

    const globalSwitch = screen.getByRole('switch', {
      name: /Activer ou désactiver tous les bandeaux/i,
    });
    expect(globalSwitch).toHaveAttribute('aria-checked', 'true');
  });

  it('permet de tout désactiver via le switch global', async () => {
    const user = userEvent.setup();
    vi.mocked(systemService.updateInfoBannerConfig).mockResolvedValue({
      ...BASE_CONFIG,
      globalEnabled: false,
      placements: { proverbe: false, conte: false, 'courses:catalog': false },
      items: BASE_CONFIG.items.map((item) => ({ ...item, enabled: false })),
      activeCount: 0,
    });

    renderWithProviders(<InfoBannersAdminPage />);

    const globalSwitch = await screen.findByRole('switch', {
      name: /Activer ou désactiver tous les bandeaux/i,
    });
    await user.click(globalSwitch);

    await waitFor(() => {
      expect(systemService.updateInfoBannerConfig).toHaveBeenCalledWith({
        globalEnabled: false,
      });
      expect(screen.getByText('Tout désactivé')).toBeInTheDocument();
    });
  });

  it('permet d’activer ou désactiver un emplacement individuellement', async () => {
    const user = userEvent.setup();
    vi.mocked(systemService.updateInfoBannerConfig).mockResolvedValue({
      ...BASE_CONFIG,
      placements: { proverbe: false, conte: true, 'courses:catalog': true },
      items: BASE_CONFIG.items.map((item) =>
        item.key === 'proverbe' ? { ...item, enabled: false } : item,
      ),
      activeCount: 2,
    });

    renderWithProviders(<InfoBannersAdminPage />);

    const proverbeSwitch = await screen.findByRole('switch', {
      name: /Proverbes & Sagesses/i,
    });
    await user.click(proverbeSwitch);

    await waitFor(() => {
      expect(systemService.updateInfoBannerConfig).toHaveBeenCalledWith({
        placements: { proverbe: false },
      });
    });
  });

  it('permet de désactiver un groupe complet, filtrer par état et prévisualiser le texte mobile FR/MG', async () => {
    const user = userEvent.setup();
    vi.mocked(systemService.getInfoBannerConfig).mockResolvedValue({
      ...BASE_CONFIG,
      placements: { proverbe: false, conte: true, 'courses:catalog': true },
      items: BASE_CONFIG.items.map((item) =>
        item.key === 'proverbe' ? { ...item, enabled: false } : item,
      ),
      activeCount: 2,
    });
    vi.mocked(systemService.updateInfoBannerConfig).mockResolvedValue({
      ...BASE_CONFIG,
      placements: { proverbe: false, conte: false, 'courses:catalog': true },
      items: BASE_CONFIG.items.map((item) =>
        item.group === 'heritage' ? { ...item, enabled: false } : item,
      ),
      activeCount: 1,
    });

    renderWithProviders(<InfoBannersAdminPage />);

    await waitFor(() => {
      expect(screen.getByText('Proverbes & Sagesses')).toBeInTheDocument();
    });

    // Filtrer uniquement les bandeaux désactivés
    await user.click(screen.getByRole('button', { name: /^Désactivés$/i }));
    expect(screen.getByText('Proverbes & Sagesses')).toBeInTheDocument();
    expect(screen.queryByText('Contes & Légendes')).not.toBeInTheDocument();

    // Remettre tous les états
    await user.click(screen.getByRole('button', { name: /^Tous états$/i }));
    expect(screen.getByText('Contes & Légendes')).toBeInTheDocument();

    // Tout activer / désactiver sur le groupe Culture (ici 1 actif sur 2 -> bouton "Tout activer")
    const groupButtons = screen.getAllByRole('button', { name: /Tout activer/i });
    await user.click(groupButtons[groupButtons.length - 1]);

    await waitFor(() => {
      expect(systemService.updateInfoBannerConfig).toHaveBeenCalledWith({
        placements: { proverbe: true, conte: true },
      });
    });

    // Aperçu mobile bilingue
    const previewButtons = screen.getAllByRole('button', { name: /Aperçu mobile/i });
    await user.click(previewButtons[0]);

    expect(screen.getByText('Authenticité des textes & Traductions')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Malagasy/i }));
    expect(
      screen.getByText('Fanamarihana momba ny fihaviana sy ny dikan-teny'),
    ).toBeInTheDocument();
  });
});
