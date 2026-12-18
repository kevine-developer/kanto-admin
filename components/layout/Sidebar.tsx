'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSession, signOut } from '@/lib/auth-client';
import {
  LayoutDashboard,
  Calendar,
  BookOpen,
  BookMarked,
  ScrollText,
  Mic,
  Quote,
  Users,
  CheckCheck,
  HelpCircle,
  Info,
  Layers,
  Puzzle,
  Award,
  HeartHandshake,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Megaphone,
  Landmark,
  Images,
  Flame,
  Gift,
  Smartphone,
  Compass,
  Building2,
  Target,
  Star,
  GraduationCap,
  Bot,
  Globe,
} from 'lucide-react';

interface AuthUser {
  name?: string | null;
  email?: string | null;
}

const COLLAPSED_W = 60;
const EXPANDED_W = 232;

const NAV_GROUPS: {
  label: string;
  items: { href: string; icon: React.ElementType; label: string }[];
}[] = [
  {
    label: 'Pilotage',
    items: [
      { href: '/', icon: LayoutDashboard, label: "Vue d'ensemble" },
      { href: '/kanto-ai', icon: Bot, label: 'Kanto AI Studio' },
      { href: '/users', icon: Users, label: 'Utilisateurs & Rôles' },
      { href: '/beta-testers', icon: Smartphone, label: 'Bêta-Testeurs Play' },
      { href: '/events', icon: Calendar, label: 'Événements & Défis' },
    ],
  },
  {
    label: 'Communauté & Partenaires',
    items: [
      { href: '/contributions', icon: HeartHandshake, label: 'Contributions' },
      { href: '/reviews', icon: Star, label: 'Avis & Témoignages' },
      { href: '/referrals', icon: Gift, label: 'Parrainage & Filleuls' },
      { href: '/partners', icon: Building2, label: 'Organisations & API' },
      { href: '/partner-events', icon: Calendar, label: 'Modération Événements' },
      { href: '/marketing-requests', icon: Target, label: 'Campagnes & Sponsoring' },
    ],
  },
  {
    label: 'Patrimoine & Savoirs',
    items: [
      { href: '/patrimoine', icon: Globe, label: 'Patrimoine & Atlas V2' },
      { href: '/histoire', icon: Landmark, label: 'Histoire & Emblèmes' },
      { href: '/contes', icon: BookOpen, label: 'Contes & Angano' },
      { href: '/proverbes', icon: ScrollText, label: 'Proverbes & Fady' },
      { href: '/kabary', icon: Mic, label: 'Discours & Kabary' },
      { href: '/citations', icon: Quote, label: 'Citations & Auteurs' },
      { href: '/raki-teny', icon: BookMarked, label: 'Mots Rares & Insolites' },
      { href: '/learning', icon: GraduationCap, label: 'Parcours & Leçons' },
    ],
  },
  {
    label: 'Jeux & Gamification',
    items: [
      { href: '/game-wizard', icon: Compass, label: 'Assistant de Jeux' },
      { href: '/true-false', icon: CheckCheck, label: 'Vrai ou Faux' },
      { href: '/word-puzzle', icon: Puzzle, label: "Remets dans l'ordre" },
      { href: '/missing-word', icon: HelpCircle, label: 'Mot Manquant' },
      { href: '/progression', icon: Award, label: 'Progression & XP' },
    ],
  },
  {
    label: 'Vitrine Mobile',
    items: [
      { href: '/welcome-slides', icon: Images, label: "Écran d'Accueil" },
      { href: '/marketing-banners', icon: Flame, label: 'Bannières Marketing' },
      { href: '/locks', icon: Layers, label: 'Visuels Jeux & Catégories' },
      { href: '/announcements', icon: Megaphone, label: 'Annonces Système' },
      { href: '/info-banners', icon: Info, label: "Bandeaux d'info" },
    ],
  },
];

/**
 * Barre de navigation latérale épurée et aérée de l'espace d'administration Kanto.
 * Les outils système et de conformité sont regroupés dans l'en-tête supérieur.
 */
export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const [collapsed, setCollapsed] = useState<boolean>(true);
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);

  useEffect(() => {
    const saved = localStorage.getItem('kanto-sidebar-collapsed');
    if (saved !== null) {
      setCollapsed(saved === 'true');
    }
  }, []);

  // Fermer automatiquement le tiroir mobile lors d'un changement de route
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('kanto-sidebar-collapsed', String(next));
      return next;
    });
  };

  useEffect(() => {
    const handleToggle = () => {
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setMobileOpen((prev) => !prev);
      } else {
        toggleCollapsed();
      }
    };
    window.addEventListener('kanto:toggle-sidebar', handleToggle);
    return () => window.removeEventListener('kanto:toggle-sidebar', handleToggle);
  }, []);

  const user = session?.user as AuthUser | undefined;
  const initial = user?.name ? user.name.charAt(0).toUpperCase() : 'A';

  const handleLogout = async () => {
    try {
      await signOut();
      router.replace('/login');
    } catch (err) {
      console.error('Erreur déconnexion:', err);
    }
  };

  const isCollapsed = collapsed && !mobileOpen;
  const w = isCollapsed ? COLLAPSED_W : EXPANDED_W;

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Navigation principale"
        className={`flex flex-col shrink-0 h-screen z-40 select-none overflow-hidden fixed top-0 left-0 md:sticky md:top-0 transition-transform duration-200 md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{
          width: w,
          minWidth: w,
          background: 'var(--sidebar-bg)',
          borderRight: '1px solid var(--sidebar-border)',
          transition:
            'width 0.22s cubic-bezier(0.4,0,0.2,1), min-width 0.22s cubic-bezier(0.4,0,0.2,1), transform 0.2s ease',
        }}
      >
        {/* Header logo + toggle */}
        <div
          className="h-14 flex items-center shrink-0 border-b border-[var(--sidebar-border)]"
          style={{
            padding: isCollapsed ? '0' : '0 16px',
            justifyContent: isCollapsed ? 'center' : 'space-between',
          }}
        >
          {isCollapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Déplier la barre latérale"
              aria-label="Déplier la barre latérale"
              className="group relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-[var(--sidebar-hover)]"
            >
              <span
                className="text-sm font-bold tracking-tight transition-opacity group-hover:opacity-0"
                style={{ color: 'var(--sidebar-fg)' }}
              >
                k<span style={{ color: 'var(--sidebar-accent)' }}>.</span>
              </span>
              <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <PanelLeftOpen size={15} style={{ color: 'var(--sidebar-accent)' }} />
              </span>
            </button>
          ) : (
            <>
              <Link href="/" className="flex items-baseline gap-1.5 overflow-hidden">
                <span
                  className="text-[15px] font-bold tracking-tight whitespace-nowrap"
                  style={{ color: 'var(--sidebar-fg)' }}
                >
                  kanto<span style={{ color: 'var(--sidebar-accent)' }}>.mg</span>
                </span>
                <span
                  className="text-[10px] uppercase tracking-wider font-medium whitespace-nowrap"
                  style={{ color: 'var(--sidebar-muted)' }}
                >
                  Admin
                </span>
              </Link>

              <button
                type="button"
                onClick={toggleCollapsed}
                title="Réduire la barre latérale"
                aria-label="Réduire la barre latérale"
                className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-[var(--sidebar-hover)]"
                style={{ color: 'var(--sidebar-muted)' }}
              >
                <PanelLeftClose size={15} />
              </button>
            </>
          )}
        </div>

        {/* Navigation principale aérée */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3.5 px-2.5 flex flex-col gap-3.5">
          {NAV_GROUPS.map((group, gi) => (
            <div key={group.label} className="space-y-1">
              {gi > 0 && (
                <div
                  className="mb-2.5 mx-1.5"
                  style={{
                    height: '1px',
                    background: 'var(--sidebar-border)',
                  }}
                />
              )}

              {!isCollapsed && (
                <div
                  className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap overflow-hidden"
                  style={{
                    color: 'var(--sidebar-muted)',
                    opacity: 0.78,
                  }}
                >
                  {group.label}
                </div>
              )}

              <div className="flex flex-col gap-1">
                {group.items.map(({ href, icon: Icon, label }) => {
                  const isActive =
                    pathname === href || (href !== '/' && pathname.startsWith(href));

                  return (
                    <Link
                      key={href}
                      href={href}
                      title={isCollapsed ? label : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      className="relative flex items-center gap-3 h-9 rounded-lg transition-colors overflow-hidden whitespace-nowrap hover:bg-[var(--sidebar-hover)]"
                      style={{
                        padding: isCollapsed ? '0' : '0 10px',
                        justifyContent: isCollapsed ? 'center' : 'flex-start',
                        background: isActive ? 'var(--sidebar-active)' : undefined,
                        color: isActive ? 'var(--sidebar-fg)' : 'var(--sidebar-muted)',
                      }}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 -translate-y-1/2 rounded-r-full shrink-0"
                          style={{
                            width: '2px',
                            height: '16px',
                            background: 'var(--sidebar-accent)',
                          }}
                        />
                      )}

                      <Icon
                        size={15}
                        aria-hidden="true"
                        className="shrink-0"
                        style={{
                          color: isActive ? 'var(--sidebar-accent)' : 'var(--sidebar-muted)',
                        }}
                      />

                      <span
                        className="text-xs font-medium overflow-hidden"
                        style={{
                          maxWidth: isCollapsed ? 0 : 170,
                          opacity: isCollapsed ? 0 : 1,
                          transition:
                            'max-width 0.22s cubic-bezier(0.4,0,0.2,1), opacity 0.15s ease',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Pied de barre latérale allégé : session + déconnexion */}
        <div
          className="py-3 px-2.5 flex flex-col gap-1 shrink-0"
          style={{ borderTop: '1px solid var(--sidebar-border)' }}
        >
          <button
            type="button"
            onClick={handleLogout}
            title="Se déconnecter"
            className="relative flex items-center gap-3 h-9 rounded-lg transition-colors cursor-pointer overflow-hidden whitespace-nowrap hover:bg-[var(--sidebar-hover)]"
            style={{
              padding: isCollapsed ? '0' : '0 10px',
              justifyContent: isCollapsed ? 'center' : 'flex-start',
              color: 'var(--sidebar-muted)',
            }}
          >
            <LogOut size={15} aria-hidden="true" className="shrink-0" />
            <span
              className="text-xs font-medium"
              style={{
                maxWidth: isCollapsed ? 0 : 170,
                opacity: isCollapsed ? 0 : 1,
                transition: 'max-width 0.22s cubic-bezier(0.4,0,0.2,1), opacity 0.15s ease',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
              }}
            >
              Déconnexion
            </span>
          </button>

          <div
            className="flex items-center gap-3 h-9 rounded-lg overflow-hidden cursor-default"
            style={{
              padding: isCollapsed ? '0' : '0 10px',
              justifyContent: isCollapsed ? 'center' : 'flex-start',
            }}
            title={user?.email || 'Administrateur'}
          >
            <div
              className="w-6 h-6 rounded-md flex items-center justify-center font-semibold text-xs shrink-0"
              style={{
                background: 'var(--sidebar-active)',
                color: 'var(--sidebar-fg)',
                border: '1px solid var(--sidebar-border)',
              }}
            >
              {initial}
            </div>
            <div
              className="flex flex-col leading-tight"
              style={{
                maxWidth: isCollapsed ? 0 : 150,
                opacity: isCollapsed ? 0 : 1,
                transition: 'max-width 0.22s cubic-bezier(0.4,0,0.2,1), opacity 0.15s ease',
                overflow: 'hidden',
              }}
            >
              <span
                className="text-[11px] font-semibold whitespace-nowrap"
                style={{ color: 'var(--sidebar-fg)' }}
              >
                {user?.name || 'Administrateur'}
              </span>
              <span
                className="text-[10px] font-mono whitespace-nowrap"
                style={{ color: 'var(--sidebar-muted)' }}
              >
                {user?.email || 'admin@kanto.mg'}
              </span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
