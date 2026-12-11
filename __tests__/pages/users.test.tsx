import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import UsersPage from '@/app/users/page';
import { systemService } from '@/services/system.service';
import type { UserAccount, UserDetails } from '@/types';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/lib/auth-client', () => ({
  useSession: () => ({
    data: {
      user: {
        id: 'admin-1',
        name: 'Admin Kanto',
        email: 'admin@kanto.mg',
        role: 'ADMIN',
      },
    },
  }),
}));

vi.mock('@/services/system.service', () => ({
  systemService: {
    getUsers: vi.fn(),
    getUserDetails: vi.fn(),
    updateUserRole: vi.fn(),
    updateUserTier: vi.fn(),
    banUser: vi.fn(),
    unbanUser: vi.fn(),
    deleteUser: vi.fn(),
    resetUserPassword: vi.fn(),
  },
}));

const MOCK_USERS: UserAccount[] = [
  {
    id: 'user-1',
    name: 'Rabe',
    username: 'rabe_mg',
    email: 'rabe@kanto.mg',
    emailVerified: true,
    role: 'USER',
    tier: 'FREE',
    tierExpiresAt: null,
    banned: false,
    banReason: null,
    banExpires: null,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    image: null,
    _count: {
      favorites: 12,
      likes: 5,
      contributions: 2,
      quizSets: 3,
      reports: 0,
    },
  },
  {
    id: 'admin-1',
    name: 'Admin Kanto',
    username: 'admin',
    email: 'admin@kanto.mg',
    emailVerified: true,
    role: 'ADMIN',
    tier: 'VIP',
    tierExpiresAt: null,
    banned: false,
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-09-01T10:00:00.000Z',
    image: null,
  },
];

const MOCK_DETAIL: UserDetails = {
  user: MOCK_USERS[0],
  accounts: [{ id: 'acc-1', providerId: 'google', createdAt: '2026-10-01T10:00:00.000Z' }],
  progress: {
    level: 5,
    totalXp: 1250,
    currentStreak: 7,
    highestStreak: 14,
  },
  metrics: {
    counts: { quizSets: 3 },
    contributions: { pending: 0, approved: 2, rejected: 0, total: 2 },
  },
  reportsAgainstUser: [],
};

describe('UsersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(systemService.getUsers).mockResolvedValue({
      data: MOCK_USERS,
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });
    vi.mocked(systemService.getUserDetails).mockResolvedValue(MOCK_DETAIL);
    vi.mocked(systemService.updateUserTier).mockResolvedValue({
      success: true,
      message: 'VIP activé',
      user: { ...MOCK_USERS[0], tier: 'VIP' },
    });
    vi.mocked(systemService.banUser).mockResolvedValue({
      success: true,
      message: 'Compte suspendu',
    });
    vi.mocked(systemService.deleteUser).mockResolvedValue({
      success: true,
      message: 'Supprimé',
    });
  });

  it('charge la liste une seule fois au montage et affiche les comptes', async () => {
    renderWithProviders(<UsersPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Rabe').length).toBeGreaterThan(0);
    });

    expect(screen.getAllByText('rabe@kanto.mg').length).toBeGreaterThan(0);
    expect(systemService.getUsers).toHaveBeenCalledTimes(1);
  });

  it('ouvre la fiche utilisateur avec les statistiques de progression', async () => {
    const user = userEvent.setup();
    renderWithProviders(<UsersPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Rabe').length).toBeGreaterThan(0);
    });

    const viewButtons = screen.getAllByRole('button', { name: /Voir la fiche de Rabe/i });
    await user.click(viewButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Fiche Utilisateur/i)).toBeInTheDocument();
      expect(screen.getByText(/1250 XP/i)).toBeInTheDocument();
    });

    expect(systemService.getUserDetails).toHaveBeenCalledWith('user-1');
  });

  it('permet d’attribuer un abonnement VIP avec durée et motif', async () => {
    const user = userEvent.setup();
    renderWithProviders(<UsersPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Rabe').length).toBeGreaterThan(0);
    });

    const vipButtons = screen.getAllByRole('button', {
      name: /Gérer l'abonnement VIP de Rabe/i,
    });
    await user.click(vipButtons[0]);

    await user.click(screen.getByRole('button', { name: /VIP Offert/i }));
    await user.click(screen.getByRole('button', { name: '3 mois' }));
    await user.type(screen.getByLabelText(/Motif administratif/i), 'Lauréat défi');
    await user.click(screen.getByRole('button', { name: /Appliquer l’abonnement/i }));

    await waitFor(() => {
      expect(systemService.updateUserTier).toHaveBeenCalledWith(
        'user-1',
        'VIP',
        90,
        'Lauréat défi',
      );
    });
  });

  it('permet de suspendre un utilisateur via la modale dédiée', async () => {
    const user = userEvent.setup();
    renderWithProviders(<UsersPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Rabe').length).toBeGreaterThan(0);
    });

    const banButtons = screen.getAllByRole('button', { name: /Suspendre Rabe/i });
    await user.click(banButtons[0]);

    await user.type(screen.getByLabelText(/Motif de suspension/i), 'Spam répété');
    await user.click(screen.getByRole('button', { name: /Confirmer la suspension/i }));

    await waitFor(() => {
      expect(systemService.banUser).toHaveBeenCalledWith('user-1', 'Spam répété', null);
    });
  });

  it('demande confirmation via ConfirmModal avant de supprimer un compte', async () => {
    const user = userEvent.setup();
    renderWithProviders(<UsersPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Rabe').length).toBeGreaterThan(0);
    });

    const deleteButtons = screen.getAllByRole('button', { name: /Supprimer Rabe/i });
    await user.click(deleteButtons[0]);

    expect(screen.getByText(/Supprimer définitivement ce compte \?/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Supprimer définitivement/i }));

    await waitFor(() => {
      expect(systemService.deleteUser).toHaveBeenCalledWith('user-1');
    });
  });
});
