import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LegalManagementPage from '@/app/cgu/page';
import { fetchApi } from '@/lib/api-client';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/lib/api-client', () => ({
  fetchApi: vi.fn(),
}));

const MOCK_LEGAL_RESPONSE = {
  documents: [
    {
      id: 'doc-terms',
      slug: 'terms',
      title: "Conditions Générales d'Utilisation",
      version: '1.2',
      effectiveDate: '1er octobre 2026',
      contentHtml: '<h2>Article 1</h2><p>Bienvenue sur Kanto.</p>',
      summary: 'Mise à jour bêta',
      requiresConsent: true,
      updatedBy: 'admin@kanto.mg',
      createdAt: '2026-09-01T10:00:00.000Z',
      updatedAt: '2026-10-01T10:00:00.000Z',
    },
    {
      id: 'doc-privacy',
      slug: 'privacy',
      title: 'Politique de confidentialité',
      version: '1.1',
      effectiveDate: '15 septembre 2026',
      contentHtml: '<h2>Données</h2><p>Chiffrement AES-256.</p>',
      summary: 'Conformité RGPD',
      requiresConsent: true,
      updatedBy: 'admin@kanto.mg',
      createdAt: '2026-09-01T10:00:00.000Z',
      updatedAt: '2026-09-15T10:00:00.000Z',
    },
  ],
  stats: {
    totalUsers: 100,
    activeVersion: '1.2',
    acceptedCurrentVersion: 85,
    acceptedOlderVersion: 10,
    unacceptedOrUnknown: 5,
    acceptanceRate: 85,
  },
};

describe('app/cgu/page - CGU & Textes Juridiques', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchApi).mockResolvedValue(MOCK_LEGAL_RESPONSE);
  });

  it('affiche les métriques de conformité et bascule entre CGU et Confidentialité sans recharger l’API', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LegalManagementPage />);

    await waitFor(() => {
      expect(screen.getAllByText('v1.2').length).toBeGreaterThan(0);
      expect(screen.getByText('85%')).toBeInTheDocument();
      expect(screen.getByText('15')).toBeInTheDocument();
    });

    expect(screen.getByDisplayValue("Conditions Générales d'Utilisation")).toBeInTheDocument();
    expect(fetchApi).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('tab', { name: /Politique de confidentialité/i }));

    expect(screen.getByDisplayValue('Politique de confidentialité')).toBeInTheDocument();
    expect(screen.getByDisplayValue('<h2>Données</h2><p>Chiffrement AES-256.</p>')).toBeInTheDocument();
    // Aucun appel réseau supplémentaire au simple basculement d'onglet
    expect(fetchApi).toHaveBeenCalledTimes(1);
  });

  it('avertit en cas de modification non publiée et permet l’aperçu HTML isolé', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LegalManagementPage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue("Conditions Générales d'Utilisation")).toBeInTheDocument();
    });

    const titleInput = screen.getByLabelText(/Titre officiel/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'CGU v1.3');

    expect(screen.getByText('Modifications non publiées')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Mobile$/i }));
    const iframe = screen.getByTitle('Aperçu du document juridique');
    expect(iframe).toHaveAttribute('sandbox', '');

    // Tenter de changer d'onglet ouvre la confirmation
    await user.click(screen.getByRole('tab', { name: /Politique de confidentialité/i }));
    expect(screen.getByText('Ignorer les modifications non publiées ?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Changer sans enregistrer/i }));
    expect(screen.getByDisplayValue('Politique de confidentialité')).toBeInTheDocument();
  });

  it('publie les modifications et confirme la réinitialisation via ConfirmModal', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchApi)
      .mockResolvedValueOnce(MOCK_LEGAL_RESPONSE)
      .mockResolvedValueOnce({
        success: true,
        message: 'Document mis à jour',
        document: MOCK_LEGAL_RESPONSE.documents[0],
      })
      .mockResolvedValueOnce(MOCK_LEGAL_RESPONSE)
      .mockResolvedValueOnce({
        success: true,
        message: 'Document réinitialisé',
        document: MOCK_LEGAL_RESPONSE.documents[0],
      })
      .mockResolvedValueOnce(MOCK_LEGAL_RESPONSE);

    renderWithProviders(<LegalManagementPage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue("Conditions Générales d'Utilisation")).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Enregistrer et publier/i }));

    await waitFor(() => {
      expect(fetchApi).toHaveBeenCalledWith(
        '/admin/legal/terms',
        expect.objectContaining({ method: 'PUT' }),
      );
    });

    await user.click(screen.getByRole('button', { name: /Rétablir le texte officiel/i }));
    expect(screen.getByText('Rétablir le texte officiel par défaut ?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Rétablir$/i }));

    await waitFor(() => {
      expect(fetchApi).toHaveBeenCalledWith('/admin/legal/terms/reset', { method: 'POST' });
    });
  });
});
