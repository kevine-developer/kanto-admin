import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { usePathname, useRouter } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import * as authClientModule from '@/lib/auth-client';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminAlertsBell', () => ({
  AdminAlertsBell: () => <div data-testid="mock-alerts-bell" />,
}));

vi.mock('@/lib/auth-client', () => ({
  useSession: vi.fn(),
  signOut: vi.fn(),
}));

describe('components/layout - Header & Sidebar aérés', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(usePathname).mockReturnValue('/settings');
    vi.mocked(useRouter).mockReturnValue({
      replace: vi.fn(),
      push: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
      prefetch: vi.fn(),
    } as unknown as ReturnType<typeof useRouter>);
    vi.mocked(authClientModule.useSession).mockReturnValue({
      data: {
        user: {
          id: 'admin-1',
          name: 'Kevine',
          email: 'admin@kanto.mg',
          role: 'ADMIN',
        },
      },
      isPending: false,
      error: null,
    } as unknown as ReturnType<typeof authClientModule.useSession>);
  });

  it('affiche les liens système déplacés dans le Header et son menu responsive', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Header />);

    expect(screen.getByText('Paramètres & Configuration')).toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: /Navigation utilitaire/i });
    expect(nav).toHaveTextContent('Notifications');
    expect(nav).toHaveTextContent('E-mails');
    expect(nav).toHaveTextContent('Audit');
    expect(nav).toHaveTextContent('CGU');
    expect(nav).toHaveTextContent('Paramètres');

    const activeLink = screen.getByRole('link', { name: 'Paramètres' });
    expect(activeLink).toHaveAttribute('aria-current', 'page');

    // Ouverture du menu compact mobile/tablette
    await user.click(screen.getByRole('button', { name: /Système/i }));
    expect(screen.getByRole('menu', { name: /Liens système et conformité/i })).toBeInTheDocument();
  });

  it('retire les liens utilitaires de la Sidebar tout en conservant les rubriques métier', () => {
    renderWithProviders(<Sidebar />);

    const aside = screen.getByLabelText(/Navigation principale/i);
    expect(aside).toHaveTextContent("Vue d'ensemble");
    expect(aside).toHaveTextContent('Utilisateurs & Rôles');
    expect(aside).toHaveTextContent('Contes & Angano');

    expect(aside.querySelector('a[href="/notifications"]')).toBeNull();
    expect(aside.querySelector('a[href="/emails"]')).toBeNull();
    expect(aside.querySelector('a[href="/audit-logs"]')).toBeNull();
    expect(aside.querySelector('a[href="/cgu"]')).toBeNull();
    expect(aside.querySelector('a[href="/settings"]')).toBeNull();
  });
});
