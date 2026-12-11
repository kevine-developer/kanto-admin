'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sun, Moon, PanelLeft, ChevronDown } from 'lucide-react';
import { useTheme } from '@/lib/theme-context';
import { AdminAlertsBell } from './AdminAlertsBell';

const PAGE_TITLES: Record<string, string> = {
  '/': "Vue d'ensemble",
  '/kanto-ai': 'Kanto AI Studio',
  '/events': 'Événements & Défis',
  '/contributions': 'Contributions & Modération',
  '/reviews': 'Avis & Témoignages',
  '/referrals': 'Parrainage & Filleuls',
  '/partners': 'Organisations & API',
  '/partner-events': 'Modération Événements',
  '/marketing-requests': 'Campagnes & Sponsoring',
  '/welcome-slides': "Écran d'Accueil & Carrousel",
  '/marketing-banners': 'Bannières Marketing',
  '/locks': 'Visuels Jeux & Catégories',
  '/announcements': 'Annonces Système',
  '/info-banners': "Bandeaux d'information",
  '/histoire': 'Histoire & Emblèmes',
  '/contes': 'Contes & Angano',
  '/proverbes': 'Proverbes & Fady',
  '/kabary': 'Discours & Kabary',
  '/citations': 'Citations & Auteurs',
  '/raki-teny': 'Mots Rares & Insolites',
  '/learning': 'Parcours & Leçons',
  '/game-wizard': 'Assistant de Jeux',
  '/true-false': 'Vrai ou Faux',
  '/word-puzzle': "Remets dans l'ordre",
  '/missing-word': 'Mot Manquant',
  '/progression': 'Progression & XP',
  '/users': 'Utilisateurs & Rôles',
  '/emails': 'E-mails Resend',
  '/audit-logs': "Journal d'Audit",
  '/beta-testers': 'Bêta-Testeurs Play',
  '/cgu': 'CGU & Juridique',
  '/notifications': 'Notifications Push',
  '/settings': 'Paramètres & Configuration',
};

export const HEADER_UTILITY_LINKS: ReadonlyArray<{ href: string; label: string }> = [
  { href: '/notifications', label: 'Notifications' },
  { href: '/emails', label: 'E-mails' },
  { href: '/audit-logs', label: 'Audit' },
  { href: '/cgu', label: 'CGU' },
  { href: '/settings', label: 'Paramètres' },
];

function resolveTitle(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  for (const [key, value] of Object.entries(PAGE_TITLES)) {
    if (key !== '/' && pathname.startsWith(key)) return value;
  }
  return 'Kanto Admin';
}

/**
 * Barre d'en-tête supérieure minimaliste de l'espace d'administration.
 * Regroupe les accès rapides système/conformité pour alléger la barre latérale.
 */
export function Header() {
  const { toggleTheme, resolvedTheme } = useTheme();
  const pathname = usePathname();
  const pageTitle = resolveTitle(pathname);
  const publicPortalUrl =
    process.env.NEXT_PUBLIC_PUBLIC_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    'http://localhost:3000';

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Fermer le menu mobile/tablette lors de la navigation
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const isUtilityActive = HEADER_UTILITY_LINKS.some(
    ({ href }) => pathname === href || pathname.startsWith(`${href}/`),
  );

  return (
    <header
      className="h-14 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0 transition-colors"
      style={{
        borderBottom: '1px solid var(--card-border)',
        background: 'var(--surface)',
      }}
    >
      {/* Gauche : Bascule barre latérale + Titre de page */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('kanto:toggle-sidebar'))}
          title="Afficher / Masquer la barre latérale"
          aria-label="Afficher / Masquer la barre latérale"
          className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-[var(--card-hover)] text-[var(--text-muted)] hover:text-[var(--foreground)] shrink-0"
        >
          <PanelLeft size={16} />
        </button>

        <div className="h-4 w-px bg-[var(--card-border)] hidden sm:block shrink-0" />

        <span
          className="text-sm font-semibold tracking-tight truncate"
          style={{ color: 'var(--foreground)' }}
        >
          {pageTitle}
        </span>
      </div>

      {/* Droite : Liens transverses (bureau lg+), menu Outils (< lg), alertes et thème */}
      <div className="flex items-center gap-2 shrink-0">
        <nav
          aria-label="Navigation utilitaire"
          className="hidden lg:flex items-center gap-1"
        >
          {HEADER_UTILITY_LINKS.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[var(--accent-light)] text-[var(--accent-text)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--foreground)] hover:bg-[var(--card-hover)]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <a
            href={publicPortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Ouvrir le portail web public Kanto MG"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--foreground)] hover:bg-[var(--card-hover)] transition-colors whitespace-nowrap"
          >
            <span>Portail</span>
            <span aria-hidden="true">↗</span>
          </a>
        </nav>

        {/* Menu compact mobile & tablette portrait (< lg) */}
        <div ref={menuRef} className="relative lg:hidden">
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              isUtilityActive || menuOpen
                ? 'border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent-text)]'
                : 'border-[var(--card-border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--card-hover)]'
            }`}
          >
            <span>Système</span>
            <ChevronDown size={13} aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-label="Liens système et conformité"
              className="absolute right-0 mt-2 w-52 rounded-xl border border-[var(--card-border)] bg-[var(--card)] shadow-lg py-1.5 z-50"
            >
              {HEADER_UTILITY_LINKS.map((item) => {
                const isActive =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    role="menuitem"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`block px-3.5 py-2 text-xs transition-colors ${
                      isActive
                        ? 'bg-[var(--accent-light)] text-[var(--accent-text)] font-semibold'
                        : 'text-[var(--foreground)] hover:bg-[var(--card-hover)]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}

              <div className="my-1 border-t border-[var(--card-border)]" />

              <a
                href={publicPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between px-3.5 py-2 text-xs text-[var(--text-muted)] hover:text-[var(--foreground)] hover:bg-[var(--card-hover)] transition-colors"
              >
                <span>Portail web</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          )}
        </div>

        <div className="h-4 w-px bg-[var(--card-border)] hidden sm:block shrink-0" />

        <AdminAlertsBell />

        <button
          type="button"
          onClick={toggleTheme}
          title={resolvedTheme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
          aria-label={resolvedTheme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
          className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-[var(--card-hover)] text-[var(--text-muted)] hover:text-[var(--foreground)]"
        >
          {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
}
