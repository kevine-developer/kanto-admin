'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2, X } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { useTheme } from '@/lib/theme-context';
import { useSession, signOut, authClient } from '@/lib/auth-client';
import { useToast } from '@/lib/hooks/useToast';
import { fetchApi } from '@/lib/api-client';
import { systemService } from '@/services/system.service';
import {
  marketingBannersService,
  MarketingBannerAiStatus,
} from '@/services/marketing-banners.service';

interface AuthUser {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  createdAt?: string;
}

type SettingsTab = 'general' | 'security' | 'system';

const EMAIL_TEMPLATES = [
  {
    id: 'beta_invitation',
    label: 'Bêta Google Play — Invitation (2 étapes)',
    desc: 'Lien de confirmation du groupe Web suivi du lien direct vers le Play Store.',
  },
  {
    id: 'beta_registration',
    label: 'Bêta — Confirmation de candidature',
    desc: 'Récapitulatif du compte, de la plateforme demandée et des étapes suivantes.',
  },
  {
    id: 'password_reset',
    label: 'Sécurité — Réinitialisation de mot de passe',
    desc: 'Lien sécurisé valable 1 heure avec lien texte de secours.',
  },
  {
    id: 'welcome',
    label: 'Bienvenue — Accueil nouvel utilisateur',
    desc: 'Présentation sobre des contenus culturels (Angano, Kabary, Tantara, Lalao).',
  },
  {
    id: 'verification',
    label: 'Activation — Confirmation d’adresse e-mail',
    desc: 'Lien d’activation de compte valable 24 heures.',
  },
  {
    id: 'feedback',
    label: 'Support — Signalement / Avis utilisateur',
    desc: 'Format structuré transmis vers la messagerie administrateur.',
  },
  {
    id: 'system',
    label: 'Supervision — Test de configuration Resend',
    desc: 'Vérification de la délivrabilité et des métadonnées d’envoi.',
  },
] as const;

const THEME_OPTIONS = [
  { id: 'light' as const, label: 'Clair', hint: 'Parchemin chaud' },
  { id: 'dark' as const, label: 'Sombre', hint: 'Charbon doux' },
  { id: 'system' as const, label: 'Système', hint: 'Selon l’appareil' },
] as const;

const ZOOM_PRESETS = [85, 100, 115, 130] as const;

const TABS: ReadonlyArray<{ id: SettingsTab; label: string; description: string }> = [
  {
    id: 'general',
    label: 'Affichage & Langues',
    description: 'Thème, densité et langues UI',
  },
  {
    id: 'security',
    label: 'Compte & Sécurité',
    description: 'Session active et mot de passe',
  },
  {
    id: 'system',
    label: 'Services & E-mails',
    description: 'API, automatisation IA et Resend',
  },
];

function getInitials(name?: string, email?: string): string {
  const source = (name || email || 'AD').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Page de configuration et paramètres de l'administration Kanto.
 * Architecture en navigation verticale sur tablette/bureau et onglets compacts sur mobile.
 */
export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme, zoomLevel, setZoomLevel, resetZoom } = useTheme();
  const { data: session } = useSession();
  const { toast } = useToast();

  const user = session?.user as AuthUser | undefined;
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');

  // Langues UI de l'application mobile
  const [appLanguages, setAppLanguages] = useState<{
    enabledUiLocales: ('fr' | 'mg')[];
    defaultUiLocale: 'fr' | 'mg';
    fr: boolean;
    mg: boolean;
    activeLanguages: ('fr' | 'mg')[];
    defaultLanguage: 'fr' | 'mg';
  }>({
    enabledUiLocales: ['fr', 'mg'],
    defaultUiLocale: 'fr',
    fr: true,
    mg: true,
    activeLanguages: ['fr', 'mg'],
    defaultLanguage: 'fr',
  });
  const [isLoadingLanguages, setIsLoadingLanguages] = useState(true);
  const [isUpdatingLanguage, setIsUpdatingLanguage] = useState<string | null>(null);

  // Sécurité & Mot de passe
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [revokeOtherSessions, setRevokeOtherSessions] = useState(true);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Diagnostic API réel
  const [isPingingApi, setIsPingingApi] = useState(false);
  const [apiStatus, setApiStatus] = useState<{
    tested: boolean;
    success: boolean;
    latencyMs?: number;
    message?: string;
  }>({ tested: false, success: false });

  // Automatisation IA des bannières
  const [bannerAiStatus, setBannerAiStatus] = useState<MarketingBannerAiStatus | null>(null);
  const [isBannerAiLoading, setIsBannerAiLoading] = useState(false);
  const [isBannerAiToggling, setIsBannerAiToggling] = useState(false);

  // Console de test & aperçu e-mails (Resend)
  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<string>('beta_invitation');
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewData, setPreviewData] = useState<{
    subject: string;
    html: string;
    text: string;
    template: string;
  } | null>(null);

  useEffect(() => {
    let isMounted = true;
    systemService
      .getAppLanguages()
      .then((data) => {
        if (isMounted && data) {
          setAppLanguages({
            enabledUiLocales: data.enabledUiLocales || data.activeLanguages,
            defaultUiLocale: data.defaultUiLocale || data.defaultLanguage,
            fr: data.fr,
            mg: data.mg,
            activeLanguages: data.activeLanguages || data.enabledUiLocales,
            defaultLanguage: data.defaultLanguage || data.defaultUiLocale,
          });
        }
      })
      .catch((err) => {
        console.error('Erreur chargement langues:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingLanguages(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'system') return;
    let isMounted = true;
    setIsBannerAiLoading(true);
    marketingBannersService
      .getAiStatus()
      .then((status) => {
        if (isMounted) setBannerAiStatus(status);
      })
      .catch(() => {
        if (isMounted) {
          setBannerAiStatus({ enabled: false, description: 'Désactivée par défaut' });
        }
      })
      .finally(() => {
        if (isMounted) setIsBannerAiLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [activeTab]);

  useEffect(() => {
    if (!isPreviewModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsPreviewModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPreviewModalOpen]);

  const handleToggleLanguage = async (lang: 'fr' | 'mg') => {
    const isCurrentlyActive = lang === 'fr' ? appLanguages.fr : appLanguages.mg;
    if (isCurrentlyActive && appLanguages.activeLanguages.length <= 1) {
      toast.error(
        "Impossible de désactiver toutes les langues : au moins une langue d'interface doit rester active.",
      );
      return;
    }

    try {
      setIsUpdatingLanguage(lang);
      const nextValue = !isCurrentlyActive;
      const nextLocales = (['fr', 'mg'] as const).filter((loc) =>
        loc === lang ? nextValue : loc === 'fr' ? appLanguages.fr : appLanguages.mg,
      );
      const res = await systemService.updateAppLanguages({
        enabledUiLocales: [...nextLocales],
        ...(nextLocales.includes(appLanguages.defaultUiLocale)
          ? { defaultUiLocale: appLanguages.defaultUiLocale }
          : {}),
      });
      setAppLanguages({
        enabledUiLocales: res.enabledUiLocales || res.activeLanguages,
        defaultUiLocale: res.defaultUiLocale || res.defaultLanguage,
        fr: res.fr,
        mg: res.mg,
        activeLanguages: res.activeLanguages || res.enabledUiLocales,
        defaultLanguage: res.defaultLanguage || res.defaultUiLocale,
      });
      toast.success(
        nextValue
          ? `Interface ${lang === 'fr' ? 'française' : 'malagasy'} activée.`
          : `Interface ${lang === 'fr' ? 'française' : 'malagasy'} désactivée : repli vers ${(res.defaultUiLocale || res.defaultLanguage).toUpperCase()}.`,
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la mise à jour de la langue');
    } finally {
      setIsUpdatingLanguage(null);
    }
  };

  const handleSetDefaultUiLocale = async (lang: 'fr' | 'mg') => {
    const isActive = lang === 'fr' ? appLanguages.fr : appLanguages.mg;
    if (!isActive || appLanguages.defaultUiLocale === lang) return;

    try {
      setIsUpdatingLanguage(`default:${lang}`);
      const res = await systemService.updateAppLanguages({
        enabledUiLocales: appLanguages.enabledUiLocales,
        defaultUiLocale: lang,
      });
      setAppLanguages({
        enabledUiLocales: res.enabledUiLocales || res.activeLanguages,
        defaultUiLocale: res.defaultUiLocale || res.defaultLanguage,
        fr: res.fr,
        mg: res.mg,
        activeLanguages: res.activeLanguages || res.enabledUiLocales,
        defaultLanguage: res.defaultLanguage || res.defaultUiLocale,
      });
      toast.success(
        `Langue par défaut définie sur ${lang === 'fr' ? 'Français (FR)' : 'Malagasy (MG)'}.`,
      );
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Erreur lors de la mise à jour de la langue par défaut',
      );
    } finally {
      setIsUpdatingLanguage(null);
    }
  };

  const testApiConnection = useCallback(async () => {
    setIsPingingApi(true);
    const start = performance.now();
    try {
      await fetchApi('/contes?limit=1');
      const latency = Math.round(performance.now() - start);
      setApiStatus({
        tested: true,
        success: true,
        latencyMs: latency,
        message: `Opérationnelle (${latency} ms)`,
      });
      toast.success(`Connexion API réussie (${latency} ms)`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Impossible de joindre le backend';
      setApiStatus({
        tested: true,
        success: false,
        message: msg,
      });
      toast.error(`Échec connexion API : ${msg}`);
    } finally {
      setIsPingingApi(false);
    }
  }, [toast]);

  const handleToggleBannerAi = async () => {
    const nextState = !bannerAiStatus?.enabled;
    try {
      setIsBannerAiToggling(true);
      const res = await marketingBannersService.updateAiStatus(nextState);
      setBannerAiStatus(res);
      toast.success(
        nextState
          ? 'Génération automatique IA activée (cycle de 48 h).'
          : 'Génération automatique IA désactivée.',
      );
    } catch {
      toast.error('Erreur lors du changement de statut IA.');
    } finally {
      setIsBannerAiToggling(false);
    }
  };

  const handleSendTestEmail = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const email = testEmailAddress.trim() || user?.email || '';
    if (!email || !email.includes('@')) {
      toast.error('Veuillez saisir une adresse e-mail valide');
      return;
    }
    try {
      setIsSendingTestEmail(true);
      const res = await systemService.sendTestEmail(email, selectedTemplate);
      toast.success(res.message || `E-mail de test envoyé à ${email}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Échec d'envoi de l'e-mail");
    } finally {
      setIsSendingTestEmail(false);
    }
  };

  const handlePreviewEmail = async () => {
    try {
      setIsPreviewLoading(true);
      const email = testEmailAddress.trim() || user?.email || 'admin@kanto.mg';
      const data = await systemService.previewEmail(email, selectedTemplate);
      setPreviewData(data);
      setIsPreviewModalOpen(true);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Échec de prévisualisation');
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error('Veuillez saisir votre mot de passe actuel');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('Le nouveau mot de passe doit comporter au moins 8 caractères');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error('Les deux nouveaux mots de passe ne correspondent pas');
      return;
    }

    try {
      setIsUpdatingPassword(true);
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions,
      });

      if (res?.error) {
        toast.error(res.error.message || 'Échec de mise à jour du mot de passe');
        return;
      }

      toast.success('Mot de passe mis à jour avec succès');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Une erreur imprévue est survenue');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      await signOut();
      router.replace('/login');
    } catch {
      toast.error('Erreur lors de la déconnexion');
      setIsLoggingOut(false);
    }
  };

  const selectedTemplateMeta =
    EMAIL_TEMPLATES.find((tmpl) => tmpl.id === selectedTemplate) ?? EMAIL_TEMPLATES[0];

  const passwordTooShort = newPassword.length > 0 && newPassword.length < 8;
  const passwordMismatch = confirmNewPassword.length > 0 && newPassword !== confirmNewPassword;

  return (
    <AdminShell>
      <div className="w-full space-y-6 pb-10">
        <PageHeader
          title="Paramètres & Configuration"
          description="Préférences d’affichage, langues de l’application, sécurité de session et supervision des services."
          actions={
            <button
              type="button"
              onClick={testApiConnection}
              disabled={isPingingApi}
              className="px-3.5 py-2 rounded-lg border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] text-xs font-semibold text-[var(--foreground)] flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              {isPingingApi && <Loader2 size={13} className="animate-spin text-[var(--accent)]" />}
              <span>{isPingingApi ? 'Test en cours...' : 'Diagnostiquer l’API'}</span>
            </button>
          }
        />

        {/* Structure responsive : navigation verticale sur tablette/desktop (md+), horizontale sur mobile */}
        <div className="grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[248px_minmax(0,1fr)] gap-6 items-start">
          <nav
            aria-label="Sections des paramètres"
            role="tablist"
            className="flex md:flex-col gap-1.5 overflow-x-auto pb-1 md:pb-0 md:sticky md:top-20"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 md:w-full text-left px-3.5 py-2.5 rounded-lg border transition cursor-pointer ${
                    isActive
                      ? 'bg-[var(--card)] border-[var(--accent)] text-[var(--foreground)]'
                      : 'bg-transparent border-transparent text-[var(--text-muted)] hover:bg-[var(--card)] hover:border-[var(--card-border)] hover:text-[var(--foreground)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{tab.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="hidden md:inline-block w-1.5 h-1.5 rounded-full bg-[var(--accent)]"
                      />
                    )}
                  </div>
                  <p className="hidden md:block text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                    {tab.description}
                  </p>
                </button>
              );
            })}
          </nav>

          {/* Panneau de contenu actif */}
          <div className="min-w-0">
            {/* ── ONGLET 1 : AFFICHAGE & LANGUES ───────────────────────────── */}
            {activeTab === 'general' && (
              <div
                id="panel-general"
                role="tabpanel"
                aria-labelledby="tab-general"
                className="space-y-5"
              >
                {/* Grille Apparence + Zoom optimisée tablette/desktop */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Thème */}
                  <section className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-4">
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--foreground)]">
                        Thème d’interface
                      </h2>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        Palette adaptée à la lecture prolongée en clair ou sombre.
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {THEME_OPTIONS.map((option) => {
                        const isSelected = theme === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setTheme(option.id)}
                            className={`px-3 py-2.5 rounded-lg border text-left transition cursor-pointer ${
                              isSelected
                                ? 'border-[var(--accent)] bg-[var(--accent-light)] text-[var(--accent-text)]'
                                : 'border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)] hover:bg-[var(--card-hover)]'
                            }`}
                          >
                            <div className="text-xs font-semibold">{option.label}</div>
                            <div className="text-[10px] text-[var(--text-muted)] mt-0.5 truncate">
                              {option.hint}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Zoom & Densité */}
                  <section className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-sm font-semibold text-[var(--foreground)]">
                          Zoom et densité visuelle
                        </h2>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                          Échelle globale de la console sur cet appareil.
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-[var(--accent-light)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                        {zoomLevel}%
                      </span>
                    </div>

                    <div className="space-y-3">
                      <input
                        id="zoom-range-slider"
                        aria-label="Niveau de zoom de l’interface"
                        type="range"
                        min={80}
                        max={130}
                        step={5}
                        value={zoomLevel}
                        onChange={(e) => setZoomLevel(Number(e.target.value))}
                        className="w-full accent-[var(--accent)] cursor-pointer"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {ZOOM_PRESETS.map((preset) => {
                            const isSelected = zoomLevel === preset;
                            return (
                              <button
                                key={preset}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => setZoomLevel(preset)}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition cursor-pointer ${
                                  isSelected
                                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                                    : 'border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)] hover:text-[var(--foreground)]'
                                }`}
                              >
                                {preset}%
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={resetZoom}
                          disabled={zoomLevel === 100}
                          className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--foreground)] disabled:opacity-40 transition cursor-pointer disabled:cursor-default"
                        >
                          Réinitialiser
                        </button>
                      </div>
                    </div>
                  </section>
                </div>

                {/* Langues de l'interface mobile */}
                <section className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--foreground)]">
                        Langues de l’interface mobile (UI)
                      </h2>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        Contrôle uniquement les langues proposées dans les menus et libellés de l’application mobile. Les contenus culturels restent conservés dans les deux langues.
                      </p>
                    </div>
                    {isLoadingLanguages && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] shrink-0">
                        <Loader2 size={13} className="animate-spin" />
                        Chargement...
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(
                      [
                        {
                          code: 'fr' as const,
                          title: 'Français (FR)',
                          subtitle: 'Navigation et libellés en français',
                          active: appLanguages.fr,
                        },
                        {
                          code: 'mg' as const,
                          title: 'Malagasy (MG)',
                          subtitle: 'Fampiasana sy teny faneva amin’ny teny malagasy',
                          active: appLanguages.mg,
                        },
                      ] as const
                    ).map((lang) => {
                      const isDefault = appLanguages.defaultUiLocale === lang.code;
                      const isOnlyActive = lang.active && appLanguages.activeLanguages.length <= 1;
                      const isBusy =
                        isUpdatingLanguage === lang.code ||
                        isUpdatingLanguage === `default:${lang.code}`;

                      return (
                        <div
                          key={lang.code}
                          className={`p-4 rounded-lg border transition space-y-3 ${
                            lang.active
                              ? 'border-[var(--accent-border)] bg-[var(--input-bg)]'
                              : 'border-[var(--card-border)] bg-[var(--background)] opacity-75'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold text-[var(--foreground)]">
                                  {lang.title}
                                </span>
                                {isDefault && lang.active && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--accent-light)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                                    Par défaut
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[var(--text-muted)] mt-1">
                                {lang.subtitle}
                              </p>
                            </div>

                            <button
                              type="button"
                              role="switch"
                              aria-checked={lang.active}
                              aria-label={`Activer l’interface ${lang.title}`}
                              disabled={isLoadingLanguages || isBusy}
                              onClick={() => handleToggleLanguage(lang.code)}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-50 ${
                                lang.active
                                  ? 'bg-[var(--accent)]'
                                  : 'bg-neutral-300 dark:bg-neutral-700'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ${
                                  lang.active ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 min-h-[20px]">
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {isOnlyActive
                                ? 'Seule langue active (requise)'
                                : lang.active
                                  ? 'Active dans l’application'
                                  : 'Masquée du sélecteur mobile'}
                            </span>

                            {lang.active && !isDefault && (
                              <button
                                type="button"
                                disabled={isUpdatingLanguage !== null}
                                onClick={() => handleSetDefaultUiLocale(lang.code)}
                                className="text-[11px] font-semibold text-[var(--accent-text)] hover:underline cursor-pointer disabled:opacity-50"
                              >
                                Définir par défaut
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {/* ── ONGLET 2 : COMPTE & SÉCURITÉ ────────────────────────────── */}
            {activeTab === 'security' && (
              <div
                id="panel-security"
                role="tabpanel"
                aria-labelledby="tab-security"
                className="space-y-5"
              >
                {/* Profil et déconnexion */}
                <section className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      aria-hidden="true"
                      className="w-10 h-10 rounded-full bg-[var(--accent-light)] border border-[var(--accent-border)] flex items-center justify-center text-xs font-semibold text-[var(--accent-text)] shrink-0"
                    >
                      {getInitials(user?.name, user?.email)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--foreground)] truncate">
                          {user?.name || 'Administrateur'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[var(--input-bg)] text-[var(--text-muted)] border border-[var(--card-border)]">
                          {user?.role || 'ADMIN'}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] font-mono truncate mt-0.5">
                        {user?.email || 'admin@kanto.mg'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="px-3.5 py-2 rounded-lg border border-red-300 dark:border-red-900/50 bg-red-50/60 dark:bg-red-950/25 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 text-xs font-semibold transition cursor-pointer disabled:opacity-50 self-start sm:self-auto shrink-0"
                  >
                    {isLoggingOut ? 'Déconnexion...' : 'Se déconnecter'}
                  </button>
                </section>

                {/* Changement de mot de passe */}
                <section className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-4">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--foreground)]">
                      Modifier le mot de passe
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Minimum 8 caractères. Recommandé après toute connexion sur un poste partagé.
                    </p>
                  </div>

                  <form onSubmit={handleChangePassword} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                      {/* Actuel */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="current-password"
                          className="block text-xs font-medium text-[var(--foreground)]"
                        >
                          Mot de passe actuel
                        </label>
                        <div className="relative">
                          <input
                            id="current-password"
                            name="currentPassword"
                            type={showCurrentPassword ? 'text' : 'password'}
                            required
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder="••••••••••••"
                            autoComplete="current-password"
                            className="w-full pl-3 pr-9 py-2 rounded-lg text-xs bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCurrentPassword((prev) => !prev)}
                            aria-label={
                              showCurrentPassword
                                ? 'Masquer le mot de passe actuel'
                                : 'Afficher le mot de passe actuel'
                            }
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-subtle)] hover:text-[var(--foreground)] cursor-pointer"
                          >
                            {showCurrentPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        </div>
                      </div>

                      {/* Nouveau */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="new-password"
                          className="block text-xs font-medium text-[var(--foreground)]"
                        >
                          Nouveau mot de passe
                        </label>
                        <div className="relative">
                          <input
                            id="new-password"
                            name="newPassword"
                            type={showNewPassword ? 'text' : 'password'}
                            required
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Min. 8 caractères"
                            autoComplete="new-password"
                            className="w-full pl-3 pr-9 py-2 rounded-lg text-xs bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword((prev) => !prev)}
                            aria-label={
                              showNewPassword
                                ? 'Masquer le nouveau mot de passe'
                                : 'Afficher le nouveau mot de passe'
                            }
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-subtle)] hover:text-[var(--foreground)] cursor-pointer"
                          >
                            {showNewPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        </div>
                        {passwordTooShort && (
                          <p className="text-[11px] text-amber-600 dark:text-amber-400">
                            Au moins 8 caractères requis.
                          </p>
                        )}
                      </div>

                      {/* Confirmation */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="confirm-new-password"
                          className="block text-xs font-medium text-[var(--foreground)]"
                        >
                          Confirmation
                        </label>
                        <div className="relative">
                          <input
                            id="confirm-new-password"
                            name="confirmNewPassword"
                            type={showConfirmNewPassword ? 'text' : 'password'}
                            required
                            value={confirmNewPassword}
                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                            placeholder="••••••••••••"
                            autoComplete="new-password"
                            className="w-full pl-3 pr-9 py-2 rounded-lg text-xs bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                            aria-label={
                              showConfirmNewPassword
                                ? 'Masquer la confirmation du mot de passe'
                                : 'Afficher la confirmation du mot de passe'
                            }
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-subtle)] hover:text-[var(--foreground)] cursor-pointer"
                          >
                            {showConfirmNewPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        </div>
                        {passwordMismatch && (
                          <p className="text-[11px] text-red-600 dark:text-red-400">
                            Les mots de passe ne correspondent pas.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[var(--card-border)]">
                      <label
                        htmlFor="revoke-other-sessions"
                        className="flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer"
                      >
                        <input
                          id="revoke-other-sessions"
                          name="revokeOtherSessions"
                          type="checkbox"
                          checked={revokeOtherSessions}
                          onChange={(e) => setRevokeOtherSessions(e.target.checked)}
                          className="accent-[var(--accent)] rounded"
                        />
                        <span>Révoquer les autres sessions actives sur d’autres appareils</span>
                      </label>

                      <button
                        type="submit"
                        disabled={
                          isUpdatingPassword ||
                          !currentPassword ||
                          newPassword.length < 8 ||
                          newPassword !== confirmNewPassword
                        }
                        className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold hover:opacity-90 transition disabled:opacity-45 flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed self-end sm:self-auto"
                      >
                        {isUpdatingPassword && <Loader2 size={13} className="animate-spin" />}
                        <span>
                          {isUpdatingPassword
                            ? 'Mise à jour...'
                            : 'Enregistrer le mot de passe'}
                        </span>
                      </button>
                    </div>
                  </form>
                </section>
              </div>
            )}

            {/* ── ONGLET 3 : SERVICES & E-MAILS ───────────────────────────── */}
            {activeTab === 'system' && (
              <div
                id="panel-system"
                role="tabpanel"
                aria-labelledby="tab-system"
                className="space-y-5"
              >
                {/* Grille Connectivité API + Automatisation IA */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Connectivité API réelle */}
                  <section className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold text-[var(--foreground)]">
                          Connectivité Backend
                        </h2>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                            !apiStatus.tested
                              ? 'bg-[var(--input-bg)] text-[var(--text-muted)] border-[var(--card-border)]'
                              : apiStatus.success
                                ? 'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent-border)]'
                                : 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25'
                          }`}
                        >
                          {!apiStatus.tested ? 'Non testée' : apiStatus.message}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        Vérifie la joignabilité de l’API et la latence réelle de réponse sur la base de données.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--card-border)]">
                      <Link
                        href="/audit-logs"
                        className="text-xs font-medium text-[var(--accent-text)] hover:underline"
                      >
                        Journal d’audit →
                      </Link>
                      <button
                        type="button"
                        onClick={testApiConnection}
                        disabled={isPingingApi}
                        className="px-3 py-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] hover:bg-[var(--card-hover)] text-xs font-semibold text-[var(--foreground)] flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                      >
                        {isPingingApi && <Loader2 size={12} className="animate-spin" />}
                        <span>{isPingingApi ? 'Test...' : 'Lancer un ping'}</span>
                      </button>
                    </div>
                  </section>

                  {/* Automatisation Bannières Gemini IA */}
                  <section className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold text-[var(--foreground)]">
                          Bannières IA (Gemini)
                        </h2>
                        {isBannerAiLoading ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                            <Loader2 size={11} className="animate-spin" />
                            Chargement
                          </span>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              bannerAiStatus?.enabled
                                ? 'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent-border)]'
                                : 'bg-[var(--input-bg)] text-[var(--text-muted)] border-[var(--card-border)]'
                            }`}
                          >
                            {bannerAiStatus?.enabled ? 'Active (48 h)' : 'Désactivée'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        Planifie la création automatique d’une bannière bilingue toutes les 48 heures. Désactivée par défaut pour préserver les quotas.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--card-border)]">
                      <Link
                        href="/marketing-banners"
                        className="text-xs font-medium text-[var(--accent-text)] hover:underline"
                      >
                        Gérer les bannières →
                      </Link>
                      <button
                        type="button"
                        onClick={handleToggleBannerAi}
                        disabled={isBannerAiToggling || isBannerAiLoading}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer disabled:opacity-50 ${
                          bannerAiStatus?.enabled
                            ? 'bg-[var(--accent)] text-white border-[var(--accent)] hover:opacity-90'
                            : 'bg-[var(--input-bg)] hover:bg-[var(--card-hover)] text-[var(--foreground)] border-[var(--card-border)]'
                        }`}
                      >
                        {isBannerAiToggling
                          ? 'Mise à jour...'
                          : bannerAiStatus?.enabled
                            ? 'Désactiver'
                            : 'Activer'}
                      </button>
                    </div>
                  </section>
                </div>

                {/* Console de test & aperçu e-mails Resend */}
                <section className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--foreground)]">
                        Modèles d’e-mails &amp; Test Resend
                      </h2>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        Prévisualisez le rendu HTML et vérifiez l’envoi réel des notifications.
                      </p>
                    </div>
                    <Link
                      href="/emails"
                      className="text-xs font-medium text-[var(--accent-text)] hover:underline shrink-0"
                    >
                      Historique des envois →
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="select-email-template"
                        className="block text-xs font-medium text-[var(--foreground)]"
                      >
                        Modèle d’e-mail
                      </label>
                      <select
                        id="select-email-template"
                        name="emailTemplate"
                        value={selectedTemplate}
                        onChange={(e) => setSelectedTemplate(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
                      >
                        {EMAIL_TEMPLATES.map((tmpl) => (
                          <option key={tmpl.id} value={tmpl.id}>
                            {tmpl.label}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {selectedTemplateMeta.desc}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="test-email-address"
                          className="text-xs font-medium text-[var(--foreground)]"
                        >
                          Adresse destinataire
                        </label>
                        {user?.email && (
                          <button
                            type="button"
                            onClick={() => setTestEmailAddress(user.email || '')}
                            className="text-[11px] font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                          >
                            Utiliser mon adresse
                          </button>
                        )}
                      </div>
                      <input
                        id="test-email-address"
                        name="testEmailAddress"
                        type="email"
                        value={testEmailAddress}
                        onChange={(e) => setTestEmailAddress(e.target.value)}
                        placeholder={user?.email || 'admin@kanto.mg'}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[var(--card-border)]">
                    <button
                      type="button"
                      onClick={handlePreviewEmail}
                      disabled={isPreviewLoading}
                      className="px-3.5 py-2 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] hover:bg-[var(--card-hover)] text-[var(--foreground)] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      {isPreviewLoading && <Loader2 size={13} className="animate-spin" />}
                      <span>{isPreviewLoading ? 'Chargement...' : 'Aperçu HTML'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSendTestEmail()}
                      disabled={isSendingTestEmail}
                      className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold hover:opacity-90 transition disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                    >
                      {isSendingTestEmail && <Loader2 size={13} className="animate-spin" />}
                      <span>{isSendingTestEmail ? 'Envoi...' : 'Envoyer un test'}</span>
                    </button>
                  </div>
                </section>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modale d'aperçu HTML */}
      {isPreviewModalOpen && previewData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="email-preview-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsPreviewModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
        >
          <div className="w-full max-w-4xl h-[88vh] bg-[var(--card)] border border-[var(--card-border)] rounded-xl flex flex-col shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--card-border)] bg-[var(--input-bg)] flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3
                  id="email-preview-title"
                  className="text-xs font-semibold text-[var(--foreground)] truncate"
                >
                  {previewData.subject}
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] font-mono truncate mt-0.5">
                  Modèle : {previewData.template}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center p-0.5 rounded-lg border border-[var(--card-border)] bg-[var(--card)] text-xs">
                  <button
                    type="button"
                    aria-pressed={previewDevice === 'desktop'}
                    onClick={() => setPreviewDevice('desktop')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                      previewDevice === 'desktop'
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    Bureau
                  </button>
                  <button
                    type="button"
                    aria-pressed={previewDevice === 'mobile'}
                    onClick={() => setPreviewDevice('mobile')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                      previewDevice === 'mobile'
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    Mobile
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPreviewModalOpen(false)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--foreground)] hover:bg-[var(--card-hover)] transition cursor-pointer"
                  aria-label="Fermer l’aperçu"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-[var(--background)] overflow-y-auto p-4 flex justify-center items-start">
              <div
                className="transition-all duration-200 border border-[var(--card-border)] rounded-lg overflow-hidden bg-white shadow-sm"
                style={{
                  width: previewDevice === 'mobile' ? '375px' : '600px',
                  maxWidth: '100%',
                  minHeight: '560px',
                }}
              >
                <iframe
                  title="Prévisualisation de l’e-mail"
                  srcDoc={previewData.html}
                  className="w-full h-[68vh] border-0"
                  sandbox="allow-same-origin allow-popups"
                />
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[var(--card-border)] bg-[var(--card)] flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] hover:bg-[var(--card-hover)] text-[var(--foreground)] text-xs font-semibold cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPreviewModalOpen(false);
                  handleSendTestEmail();
                }}
                disabled={isSendingTestEmail}
                className="px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold hover:opacity-90 transition disabled:opacity-50 cursor-pointer"
              >
                Envoyer un test
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
