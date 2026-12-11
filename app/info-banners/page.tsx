'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useToast } from '@/lib/hooks/useToast';
import {
  systemService,
  type InfoBannerConfig,
  type InfoBannerPlacementItem,
} from '@/services/system.service';

type GroupFilter = 'ALL' | 'heritage' | 'courses';
type StatusFilter = 'ALL' | 'ENABLED' | 'DISABLED';

const GROUP_LABELS: Record<
  'heritage' | 'courses',
  {
    title: string;
    subtitle: string;
    badge: string;
    previewFr: { title: string; shortText: string; fullText: string };
    previewMg: { title: string; shortText: string; fullText: string };
  }
> = {
  heritage: {
    title: 'Contenus Culturels & Traditions',
    subtitle:
      'Avertissement sur l’authenticité des textes anciens et le caractère non officiel des traductions.',
    badge: 'Textes & traductions',
    previewFr: {
      title: 'Authenticité des textes & Traductions',
      shortText:
        'Certains contenus ne sont pas encore pleinement authentifiés ni totalement fidèles aux versions originales d’époque, et les traductions ne sont pas officielles. Un travail de révision est activement mené avec des professionnels.',
      fullText:
        'Kanto MG s’efforce de rassembler et préserver les trésors de la tradition orale et écrite. Plusieurs récits, proverbes et sagesses comportent des variantes régionales et les traductions françaises restent à visée d’initiation.',
    },
    previewMg: {
      title: 'Fanamarihana momba ny fihaviana sy ny dikan-teny',
      shortText:
        'Misy amin’ireo votoaty eto no mbola tsy voamarina tanteraka ny fiaviany tany am-boalohany ary tsy ofisialy ny dikan-teny. Misy ny asa fikarohana sy fanamarinana miaraka amin’ireo manampahaizana.',
      fullText:
        'Ny tanjon’ny Kanto MG dia ny hanangona sy hitahiry ny vakoka am-bava sy an-tsoratra malagasy, ary manatanteraka fanamarinana mitohy miaraka amin’ireo mpikaroka sy manam-pahaizana.',
    },
  },
  courses: {
    title: 'Cours & Parcours Pédagogiques',
    subtitle:
      'Bandeau signalant que certains contenus, traductions ou prononciations sont en cours de vérification.',
    badge: 'Cours en vérification',
    previewFr: {
      title: 'Contenus en cours de vérification',
      shortText:
        'Certains contenus, traductions ou prononciations de ces cours ne sont pas encore totalement exacts. Des vérifications et améliorations sont actuellement en cours.',
      fullText:
        'Kanto MG enrichit et vérifie progressivement ses parcours pédagogiques (langue malgache, dialectes, histoire, citoyenneté, traditions) avec des relectures régulières de spécialistes.',
    },
    previewMg: {
      title: 'Votoatiny eo am-panamarinana',
      shortText:
        'Mbola misy amin’ireo votoaty, dikan-teny na fanononana ato anatin’ny lesona no tsy mbola marina tanteraka. Efa mandeha ny asa fanamarinana sy fanatsarana.',
      fullText:
        'Manatsara sy manamarina tsikelikely ireo lalam-pianarana rehetra ny ekipan’ny Kanto MG miaraka amin’ireo mpampianatra sy manam-pahaizana.',
    },
  },
};

export default function InfoBannersAdminPage() {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [config, setConfig] = useState<InfoBannerConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isUpdatingGlobal, setIsUpdatingGlobal] = useState(false);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [updatingGroup, setUpdatingGroup] = useState<'heritage' | 'courses' | null>(null);

  const [groupFilter, setGroupFilter] = useState<GroupFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [previewVariant, setPreviewVariant] = useState<'heritage' | 'courses' | null>(null);
  const [previewLang, setPreviewLang] = useState<'fr' | 'mg'>('fr');
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const loadConfig = useCallback(async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const data = await systemService.getInfoBannerConfig();
      setConfig(data);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Impossible de charger la configuration des bandeaux d'information.";
      setLoadError(msg);
      toastRef.current.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleToggleGlobal = async () => {
    if (!config || isUpdatingGlobal) return;
    const nextGlobal = !config.globalEnabled;
    const previous = config;

    const nextItems = config.items.map((item) => ({ ...item, enabled: nextGlobal }));
    const nextPlacements: Record<string, boolean> = {};
    for (const item of nextItems) nextPlacements[item.key] = nextGlobal;

    setConfig({
      ...config,
      globalEnabled: nextGlobal,
      placements: nextPlacements,
      items: nextItems,
      activeCount: nextGlobal ? config.totalCount : 0,
    });

    try {
      setIsUpdatingGlobal(true);
      const updated = await systemService.updateInfoBannerConfig({ globalEnabled: nextGlobal });
      setConfig(updated);
      toast.success(
        nextGlobal
          ? 'Tous les bandeaux d’information ont été activés.'
          : 'Tous les bandeaux d’information ont été désactivés.',
      );
    } catch (err: unknown) {
      setConfig(previous);
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la mise à jour globale.');
    } finally {
      setIsUpdatingGlobal(false);
    }
  };

  const handleEnableAll = async () => {
    if (!config || isUpdatingGlobal) return;
    const previous = config;
    try {
      setIsUpdatingGlobal(true);
      const updated = await systemService.updateInfoBannerConfig({ globalEnabled: true });
      setConfig(updated);
      toast.success('Tous les bandeaux d’information ont été activés.');
    } catch (err: unknown) {
      setConfig(previous);
      toast.error(err instanceof Error ? err.message : 'Erreur lors de l’activation complète.');
    } finally {
      setIsUpdatingGlobal(false);
    }
  };

  const handleToggleGroup = async (group: 'heritage' | 'courses', nextValue: boolean) => {
    if (!config || isUpdatingGlobal || updatingGroup) return;
    const groupItems = config.items.filter((item) => item.group === group);
    if (groupItems.length === 0) return;

    const previous = config;
    const placementsPatch: Record<string, boolean> = {};
    for (const item of groupItems) {
      placementsPatch[item.key] = nextValue;
    }

    const nextPlacements: Record<string, boolean> = {
      ...(config.globalEnabled ? config.placements : {}),
      ...placementsPatch,
    };
    if (!config.globalEnabled && nextValue) {
      for (const item of config.items) {
        if (item.group !== group) nextPlacements[item.key] = false;
      }
    }

    const nextItems = config.items.map((it) => ({
      ...it,
      enabled: Boolean(nextPlacements[it.key]),
    }));
    const nextActiveCount = nextItems.filter((it) => it.enabled).length;

    setConfig({
      ...config,
      globalEnabled: nextActiveCount > 0,
      placements: nextPlacements,
      items: nextItems,
      activeCount: nextActiveCount,
    });

    try {
      setUpdatingGroup(group);
      const updated = await systemService.updateInfoBannerConfig({ placements: placementsPatch });
      setConfig(updated);
      toast.success(
        nextValue
          ? `Bandeaux activés pour « ${GROUP_LABELS[group].title} ».`
          : `Bandeaux désactivés pour « ${GROUP_LABELS[group].title} ».`,
      );
    } catch (err: unknown) {
      setConfig(previous);
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la mise à jour du groupe.');
    } finally {
      setUpdatingGroup(null);
    }
  };

  const handleTogglePlacement = async (item: InfoBannerPlacementItem) => {
    if (!config || isUpdatingGlobal || updatingKey === item.key) return;
    const effectiveCurrent = config.globalEnabled && item.enabled;
    const nextValue = !effectiveCurrent;
    const previous = config;

    const nextPlacements: Record<string, boolean> = {
      ...config.placements,
      [item.key]: nextValue,
    };
    if (!config.globalEnabled && nextValue) {
      for (const other of config.items) {
        if (other.key !== item.key) nextPlacements[other.key] = false;
      }
    }

    const nextItems = config.items.map((it) => ({
      ...it,
      enabled: Boolean(nextPlacements[it.key]),
    }));
    const nextActiveCount = nextItems.filter((it) => it.enabled).length;

    setConfig({
      ...config,
      globalEnabled: nextActiveCount > 0,
      placements: nextPlacements,
      items: nextItems,
      activeCount: nextActiveCount,
    });

    try {
      setUpdatingKey(item.key);
      const updated = await systemService.updateInfoBannerConfig({
        placements: { [item.key]: nextValue },
      });
      setConfig(updated);
      toast.success(
        nextValue
          ? `Bandeau activé sur « ${item.labelFr} ».`
          : `Bandeau désactivé sur « ${item.labelFr} ».`,
      );
    } catch (err: unknown) {
      setConfig(previous);
      toast.error(
        err instanceof Error ? err.message : `Erreur lors de la mise à jour de « ${item.labelFr} ».`,
      );
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleConfirmResetDefaults = async () => {
    if (!config || isUpdatingGlobal) return;
    const defaultPlacements: Record<string, boolean> = {};
    for (const item of config.items) {
      defaultPlacements[item.key] = item.defaultEnabled;
    }

    try {
      setIsUpdatingGlobal(true);
      const updated = await systemService.updateInfoBannerConfig({
        placements: defaultPlacements,
      });
      setConfig(updated);
      setIsResetConfirmOpen(false);
      toast.success('Paramètres par défaut rétablis.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la réinitialisation.');
    } finally {
      setIsUpdatingGlobal(false);
    }
  };

  const filteredItems = useMemo(() => {
    if (!config?.items) return [];
    const q = searchQuery.trim().toLowerCase();
    return config.items.filter((item) => {
      if (groupFilter !== 'ALL' && item.group !== groupFilter) return false;
      const isEffectiveActive = config.globalEnabled && item.enabled;
      if (statusFilter === 'ENABLED' && !isEffectiveActive) return false;
      if (statusFilter === 'DISABLED' && isEffectiveActive) return false;
      if (!q) return true;
      return (
        item.labelFr.toLowerCase().includes(q) ||
        item.labelMg.toLowerCase().includes(q) ||
        item.screenFr.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q)
      );
    });
  }, [config, groupFilter, searchQuery, statusFilter]);

  const groupedSections = useMemo(() => {
    const groups: ('heritage' | 'courses')[] = ['heritage', 'courses'];
    return groups
      .map((group) => ({
        group,
        meta: GROUP_LABELS[group],
        items: filteredItems.filter((item) => item.group === group),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [filteredItems]);

  const activeCount = config?.activeCount ?? 0;
  const totalCount = config?.totalCount ?? 0;
  const allEnabled = totalCount > 0 && activeCount === totalCount;
  const isPartial = Boolean(config?.globalEnabled) && activeCount > 0 && activeCount < totalCount;

  const heritageItems = config?.items.filter((i) => i.group === 'heritage') ?? [];
  const coursesItems = config?.items.filter((i) => i.group === 'courses') ?? [];
  const heritageActive = heritageItems.filter((i) => config?.globalEnabled && i.enabled).length;
  const coursesActive = coursesItems.filter((i) => config?.globalEnabled && i.enabled).length;

  return (
    <AdminShell>
      <div className="w-full space-y-5 pb-10">
        <PageHeader
          title="Bandeaux d'information"
          description="Activez ou désactivez globalement ou par écran le bandeau d'information sur l'authenticité des textes, traductions et cours en vérification."
          badge={
            config ? (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border border-[var(--card-border)] bg-[var(--card)] text-[var(--accent-text)]">
                {activeCount} / {totalCount} actif{activeCount > 1 ? 's' : ''}
              </span>
            ) : null
          }
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              {config && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsResetConfirmOpen(true)}
                  disabled={isLoading || isUpdatingGlobal}
                >
                  Rétablir par défaut
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={loadConfig}
                disabled={isLoading || isUpdatingGlobal}
              >
                Actualiser
              </Button>
            </div>
          }
        />

        {isLoading && !config ? (
          <div className="py-16 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
            <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
            <span>Chargement de la configuration des bandeaux…</span>
          </div>
        ) : !config ? (
          <div className="py-14 px-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-2">
            <p className="text-xs text-[var(--text-muted)]">
              {loadError || "Impossible de récupérer les paramètres des bandeaux d'information."}
            </p>
            <Button variant="outline" size="sm" onClick={loadConfig}>
              Réessayer
            </Button>
          </div>
        ) : (
          <>
            {/* Bloc supérieur : Switch global + Synthèse par domaine */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4">
              <div className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[var(--foreground)]">
                      Switch global — Tous les emplacements
                    </span>
                    {allEnabled ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[var(--accent-light)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                        Tout activé
                      </span>
                    ) : isPartial ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                        Activation partielle ({activeCount}/{totalCount})
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[var(--input-bg)] text-[var(--text-muted)] border border-[var(--card-border)]">
                        Tout désactivé
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    Contrôle l’affichage temps réel des bandeaux sur l’ensemble des écrans et catégories de l’application mobile.
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
                  {isPartial && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleEnableAll}
                      disabled={isUpdatingGlobal}
                    >
                      Tout activer
                    </Button>
                  )}

                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.globalEnabled}
                    aria-label="Activer ou désactiver tous les bandeaux d'information"
                    disabled={isUpdatingGlobal}
                    onClick={handleToggleGlobal}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-50 ${
                      config.globalEnabled
                        ? 'bg-[var(--accent)]'
                        : 'bg-neutral-300 dark:bg-neutral-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                        config.globalEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Synthèse rapide & aperçu mobile */}
              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] flex flex-col justify-between gap-1.5">
                  <div className="text-[11px] text-[var(--text-muted)]">Culture</div>
                  <div className="text-base font-mono font-semibold text-[var(--foreground)]">
                    {heritageActive}/{heritageItems.length}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewVariant('heritage')}
                    className="text-left text-[11px] font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                  >
                    Aperçu texte →
                  </button>
                </div>

                <div className="p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] flex flex-col justify-between gap-1.5">
                  <div className="text-[11px] text-[var(--text-muted)]">Cours</div>
                  <div className="text-base font-mono font-semibold text-[var(--foreground)]">
                    {coursesActive}/{coursesItems.length}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewVariant('courses')}
                    className="text-left text-[11px] font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                  >
                    Aperçu texte →
                  </button>
                </div>
              </div>
            </div>

            {/* Barre de recherche et filtres (groupe + état) */}
            <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search
                  size={14}
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
                />
                <input
                  type="search"
                  aria-label="Rechercher un écran, une catégorie ou une clé"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un écran, une catégorie ou une clé…"
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg text-xs border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filtrer par groupe"
                  className="inline-flex items-center p-0.5 rounded-lg bg-[var(--input-bg)] border border-[var(--card-border)]"
                >
                  {(
                    [
                      { id: 'ALL' as const, label: `Tout (${config.items.length})` },
                      { id: 'heritage' as const, label: `Culture (${heritageItems.length})` },
                      { id: 'courses' as const, label: `Cours (${coursesItems.length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={groupFilter === tab.id}
                      onClick={() => setGroupFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                        groupFilter === tab.id
                          ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div
                  role="group"
                  aria-label="Filtrer par état"
                  className="inline-flex items-center p-0.5 rounded-lg bg-[var(--input-bg)] border border-[var(--card-border)]"
                >
                  {(
                    [
                      { id: 'ALL' as const, label: 'Tous états' },
                      { id: 'ENABLED' as const, label: 'Actifs' },
                      { id: 'DISABLED' as const, label: 'Désactivés' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      aria-pressed={statusFilter === st.id}
                      onClick={() => setStatusFilter(st.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                        statusFilter === st.id
                          ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sections et emplacements en grille 2 colonnes tablette/bureau */}
            {groupedSections.length === 0 ? (
              <div className="py-14 px-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center text-xs text-[var(--text-muted)]">
                Aucun emplacement ne correspond à votre recherche ou filtre actuel.
              </div>
            ) : (
              <div className="space-y-5">
                {groupedSections.map((section) => {
                  const fullGroupItems = config.items.filter((it) => it.group === section.group);
                  const sectionActiveCount = fullGroupItems.filter(
                    (it) => config.globalEnabled && it.enabled,
                  ).length;
                  const allSectionEnabled =
                    fullGroupItems.length > 0 && sectionActiveCount === fullGroupItems.length;
                  const isSectionBusy = updatingGroup === section.group;

                  return (
                    <section
                      key={section.group}
                      className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden"
                    >
                      <div className="px-4 py-3.5 border-b border-[var(--card-border)] bg-[var(--input-bg)] flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-xs font-semibold text-[var(--foreground)]">
                              {section.meta.title}
                            </h2>
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-[var(--accent-light)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                              {sectionActiveCount}/{fullGroupItems.length}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                            {section.meta.subtitle}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewVariant(section.group)}
                            className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] text-[var(--foreground)] cursor-pointer"
                          >
                            Aperçu mobile
                          </button>

                          <button
                            type="button"
                            disabled={isUpdatingGlobal || isSectionBusy}
                            onClick={() => handleToggleGroup(section.group, !allSectionEnabled)}
                            className="px-2.5 py-1 rounded-md text-[11px] font-semibold border border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent-text)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                          >
                            {isSectionBusy
                              ? 'Mise à jour…'
                              : allSectionEnabled
                                ? 'Tout désactiver'
                                : 'Tout activer'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px md:bg-[var(--card-border)]">
                        {section.items.map((item) => {
                          const isEffectiveActive = config.globalEnabled && item.enabled;
                          const isItemBusy = updatingKey === item.key;

                          return (
                            <div
                              key={item.key}
                              className={`px-4 py-3.5 bg-[var(--card)] flex items-center justify-between gap-4 transition-colors hover:bg-[var(--card-hover)] ${
                                !isEffectiveActive ? 'opacity-75' : ''
                              }`}
                            >
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-semibold text-[var(--foreground)]">
                                    {item.labelFr}
                                  </span>
                                  <span className="text-[11px] text-[var(--text-muted)]">
                                    · {item.labelMg}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap text-[11px] text-[var(--text-muted)]">
                                  <span>{item.screenFr}</span>
                                  <code className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--input-bg)] border border-[var(--card-border)] text-[var(--text-subtle)]">
                                    {item.key}
                                  </code>
                                </div>
                              </div>

                              <div className="flex items-center gap-2.5 shrink-0">
                                {isItemBusy && (
                                  <Loader2
                                    size={13}
                                    className="animate-spin text-[var(--accent)]"
                                  />
                                )}

                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={isEffectiveActive}
                                  aria-label={`Activer ou désactiver le bandeau pour ${item.labelFr}`}
                                  disabled={isUpdatingGlobal || isItemBusy || isSectionBusy}
                                  onClick={() => handleTogglePlacement(item)}
                                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-50 ${
                                    isEffectiveActive
                                      ? 'bg-[var(--accent)]'
                                      : 'bg-neutral-300 dark:bg-neutral-700'
                                  }`}
                                >
                                  <span
                                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ${
                                      isEffectiveActive ? 'translate-x-4' : 'translate-x-0'
                                    }`}
                                  />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modale d'aperçu du texte réel affiché sur mobile */}
      <Modal
        isOpen={previewVariant !== null}
        onClose={() => setPreviewVariant(null)}
        title={
          previewVariant ? `Aperçu mobile — ${GROUP_LABELS[previewVariant].badge}` : 'Aperçu mobile'
        }
        subtitle="Rendu bilingue affiché aux utilisateurs sur iOS et Android"
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-between gap-2 w-full">
            <div className="inline-flex items-center p-0.5 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]">
              {(['fr', 'mg'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  aria-pressed={previewLang === lang}
                  onClick={() => setPreviewLang(lang)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                    previewLang === lang
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {lang === 'fr' ? 'Français' : 'Malagasy'}
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPreviewVariant(null)}>
              Fermer
            </Button>
          </div>
        }
      >
        {previewVariant && (() => {
          const copy =
            previewLang === 'fr'
              ? GROUP_LABELS[previewVariant].previewFr
              : GROUP_LABELS[previewVariant].previewMg;
          return (
            <div className="space-y-3">
              <div className="p-4 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-light)] space-y-1.5">
                <div className="text-xs font-semibold text-[var(--accent-text)]">
                  {copy.title}
                </div>
                <p className="text-xs text-[var(--foreground)] leading-relaxed">
                  {copy.shortText}
                </p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--input-bg)] space-y-1">
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Note développée (clic « En savoir plus »)
                </div>
                <p className="text-xs text-[var(--foreground)] leading-relaxed">{copy.fullText}</p>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Modale confirmation rétablissement par défaut */}
      <ConfirmModal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={handleConfirmResetDefaults}
        title="Rétablir la configuration par défaut ?"
        description="Tous les emplacements retrouveront leur état initial recommandé (13 bandeaux actifs)."
        confirmText="Rétablir"
        variant="warning"
        isLoading={isUpdatingGlobal}
      />
    </AdminShell>
  );
}
