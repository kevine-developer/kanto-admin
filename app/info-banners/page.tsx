'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { SearchBar, LoadingState, EmptyState } from '@/components/ui';
import { useToast } from '@/lib/hooks/useToast';
import {
  systemService,
  type InfoBannerConfig,
  type InfoBannerPlacementItem,
} from '@/services/system.service';
import {
  BookOpen,
  GraduationCap,
  Info,
  Loader2,
  RefreshCw,
} from 'lucide-react';

type GroupFilter = 'ALL' | 'heritage' | 'courses';

const GROUP_LABELS: Record<'heritage' | 'courses', { title: string; subtitle: string; badge: string }> = {
  heritage: {
    title: 'Contenus Culturels & Traditions',
    subtitle: 'Bandeau sur l’authenticité des textes anciens et le caractère non officiel des traductions.',
    badge: 'Textes & traductions',
  },
  courses: {
    title: 'Cours & Parcours Pédagogiques',
    subtitle: 'Bandeau avertissant que certains contenus, traductions ou prononciations sont en cours de vérification.',
    badge: 'Cours en vérification',
  },
};

export default function InfoBannersAdminPage() {
  const { toast } = useToast();

  const [config, setConfig] = useState<InfoBannerConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdatingGlobal, setIsUpdatingGlobal] = useState(false);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const loadConfig = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await systemService.getInfoBannerConfig();
      setConfig(data);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Impossible de charger la configuration des bandeaux d'information.";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleToggleGlobal = async () => {
    if (!config || isUpdatingGlobal) return;
    const nextGlobal = !config.globalEnabled;
    const previous = config;

    // Mise à jour optimiste : le switch global active ou désactive tous les emplacements
    const nextItems = config.items.map((item) => ({
      ...item,
      enabled: nextGlobal,
    }));
    const nextPlacements: Record<string, boolean> = {};
    for (const item of nextItems) {
      nextPlacements[item.key] = nextGlobal;
    }

    setConfig({
      ...config,
      globalEnabled: nextGlobal,
      placements: nextPlacements,
      items: nextItems,
      activeCount: nextGlobal ? config.totalCount : 0,
    });

    try {
      setIsUpdatingGlobal(true);
      const updated = await systemService.updateInfoBannerConfig({
        globalEnabled: nextGlobal,
      });
      setConfig(updated);
      toast.success(
        nextGlobal
          ? 'Tous les bandeaux d’information ont été activés.'
          : 'Tous les bandeaux d’information ont été désactivés.',
      );
    } catch (err: unknown) {
      setConfig(previous);
      const msg =
        err instanceof Error
          ? err.message
          : 'Erreur lors de la mise à jour globale.';
      toast.error(msg);
    } finally {
      setIsUpdatingGlobal(false);
    }
  };

  const handleEnableAll = async () => {
    if (!config || isUpdatingGlobal) return;
    const previous = config;

    try {
      setIsUpdatingGlobal(true);
      const updated = await systemService.updateInfoBannerConfig({
        globalEnabled: true,
      });
      setConfig(updated);
      toast.success('Tous les bandeaux d’information ont été activés.');
    } catch (err: unknown) {
      setConfig(previous);
      const msg =
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’activation complète.';
      toast.error(msg);
    } finally {
      setIsUpdatingGlobal(false);
    }
  };

  const handleTogglePlacement = async (item: InfoBannerPlacementItem) => {
    if (!config || isUpdatingGlobal || updatingKey === item.key) return;
    const effectiveCurrent = config.globalEnabled && item.enabled;
    const nextValue = !effectiveCurrent;
    const previous = config;

    // Mise à jour optimiste sur l'emplacement ciblé
    const nextPlacements: Record<string, boolean> = {
      ...config.placements,
      [item.key]: nextValue,
    };
    if (!config.globalEnabled && nextValue) {
      // Si tout était désactivé globalement et qu'on rallume un écran précis,
      // les autres restent désactivés pendant que globalEnabled repasse à true
      for (const other of config.items) {
        if (other.key !== item.key) {
          nextPlacements[other.key] = false;
        }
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
      const msg =
        err instanceof Error
          ? err.message
          : `Erreur lors de la mise à jour de « ${item.labelFr} ».`;
      toast.error(msg);
    } finally {
      setUpdatingKey(null);
    }
  };

  const filteredItems = useMemo(() => {
    if (!config?.items) return [];
    const q = searchQuery.trim().toLowerCase();
    return config.items.filter((item) => {
      if (groupFilter !== 'ALL' && item.group !== groupFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.labelFr.toLowerCase().includes(q) ||
        item.labelMg.toLowerCase().includes(q) ||
        item.screenFr.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q)
      );
    });
  }, [config, groupFilter, searchQuery]);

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

  return (
    <AdminShell>
      <div className="space-y-5 max-w-5xl mx-auto pb-12">
        <PageHeader
          title="Bandeaux d'information"
          description="Activez ou désactivez globalement ou par écran le bandeau d'information sur l'authenticité des textes, traductions et cours en vérification."
          icon={Info}
          badge={
            config ? (
              <span
                className="text-xs px-2 py-0.5 rounded font-mono font-medium"
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--card-border)',
                  color: 'var(--text-muted)',
                }}
              >
                {activeCount} / {totalCount} actif{activeCount > 1 ? 's' : ''}
              </span>
            ) : null
          }
          actions={
            <button
              type="button"
              onClick={loadConfig}
              disabled={isLoading || isUpdatingGlobal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] hover:text-[var(--foreground)] hover:bg-[var(--card-hover)] transition-colors cursor-pointer text-xs font-medium disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Actualiser</span>
            </button>
          }
        />

        {isLoading && !config ? (
          <LoadingState message="Chargement de la configuration des bandeaux..." />
        ) : !config ? (
          <EmptyState
            icon={Info}
            title="Configuration indisponible"
            description="Impossible de récupérer les paramètres des bandeaux d'information."
          />
        ) : (
          <>
            {/* ── Interrupteur Global ────────────────────────────────────────── */}
            <div className="p-4 sm:p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-[var(--foreground)]">
                    Switch global — Tous les emplacements
                  </span>
                  {allEnabled ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      Tout activé
                    </span>
                  ) : isPartial ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                      Activation partielle ({activeCount}/{totalCount})
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--input-bg)] text-[var(--text-muted)] border border-[var(--card-border)]">
                      Tout désactivé
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Permet d&apos;activer ou de désactiver d&apos;un seul geste le bandeau d&apos;information sur l&apos;ensemble des écrans et catégories de l&apos;application mobile.
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
                {isPartial && (
                  <button
                    type="button"
                    onClick={handleEnableAll}
                    disabled={isUpdatingGlobal}
                    className="px-2.5 py-1 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent-text)] text-[11px] font-semibold hover:opacity-85 transition cursor-pointer disabled:opacity-50"
                  >
                    Tout activer
                  </button>
                )}

                <button
                  type="button"
                  role="switch"
                  aria-checked={config.globalEnabled}
                  aria-label="Activer ou désactiver tous les bandeaux d'information"
                  disabled={isUpdatingGlobal}
                  onClick={handleToggleGlobal}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden disabled:opacity-50 ${
                    config.globalEnabled
                      ? 'bg-[var(--accent)]'
                      : 'bg-neutral-300 dark:bg-neutral-700'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                      config.globalEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* ── Barre de recherche & filtres de groupes ─────────────────────── */}
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Rechercher un écran, une catégorie ou une clé..."
              totalCount={filteredItems.length}
              filters={
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--input-bg)] border border-[var(--card-border)]">
                  {[
                    { id: 'ALL' as const, label: `Tout (${config.items.length})` },
                    {
                      id: 'heritage' as const,
                      label: `Culture (${config.items.filter((i) => i.group === 'heritage').length})`,
                    },
                    {
                      id: 'courses' as const,
                      label: `Cours (${config.items.filter((i) => i.group === 'courses').length})`,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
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
              }
            />

            {/* ── Liste des emplacements ──────────────────────────────────────── */}
            {groupedSections.length === 0 ? (
              <EmptyState
                icon={Info}
                title="Aucun emplacement trouvé"
                description="Aucun écran ne correspond à votre recherche actuelle."
              />
            ) : (
              <div className="space-y-4">
                {groupedSections.map((section) => {
                  const SectionIcon =
                    section.group === 'courses' ? GraduationCap : BookOpen;
                  const sectionActiveCount = section.items.filter(
                    (it) => config.globalEnabled && it.enabled,
                  ).length;

                  return (
                    <div
                      key={section.group}
                      className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden"
                    >
                      {/* En-tête de section */}
                      <div className="px-4 py-3 border-b border-[var(--card-border)] bg-[var(--input-bg)]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <SectionIcon
                            size={16}
                            className="text-[var(--accent)] mt-0.5 shrink-0"
                          />
                          <div>
                            <h2 className="text-xs font-bold text-[var(--foreground)]">
                              {section.meta.title}
                            </h2>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {section.meta.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[var(--card)] border border-[var(--card-border)] text-[var(--text-muted)]">
                            {section.meta.badge}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--accent-light)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                            {sectionActiveCount}/{section.items.length}
                          </span>
                        </div>
                      </div>

                      {/* Lignes d'emplacements */}
                      <div className="divide-y divide-[var(--card-border)]">
                        {section.items.map((item) => {
                          const isEffectiveActive =
                            config.globalEnabled && item.enabled;
                          const isItemBusy = updatingKey === item.key;

                          return (
                            <div
                              key={item.key}
                              className={`px-4 py-3 flex items-center justify-between gap-4 transition-colors hover:bg-[var(--card-hover)]/40 ${
                                !isEffectiveActive ? 'opacity-75' : ''
                              }`}
                            >
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-semibold text-[var(--foreground)]">
                                    {item.labelFr}
                                  </span>
                                  <span className="text-[11px] text-[var(--text-muted)]">
                                    • {item.labelMg}
                                  </span>
                                  <code className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--input-bg)] border border-[var(--card-border)] text-[var(--text-subtle)]">
                                    {item.key}
                                  </code>
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  Écran : {item.screenFr}
                                </div>
                              </div>

                              <div className="flex items-center gap-3 shrink-0">
                                {isItemBusy ? (
                                  <Loader2
                                    size={14}
                                    className="animate-spin text-[var(--accent)]"
                                  />
                                ) : (
                                  <span
                                    className={`hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                      isEffectiveActive
                                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                        : 'bg-[var(--input-bg)] text-[var(--text-muted)] border-[var(--card-border)]'
                                    }`}
                                  >
                                    {isEffectiveActive ? 'Activé' : 'Désactivé'}
                                  </span>
                                )}

                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={isEffectiveActive}
                                  aria-label={`Activer ou désactiver le bandeau pour ${item.labelFr}`}
                                  disabled={isUpdatingGlobal || isItemBusy}
                                  onClick={() => handleTogglePlacement(item)}
                                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden disabled:opacity-50 ${
                                    isEffectiveActive
                                      ? 'bg-[var(--accent)]'
                                      : 'bg-neutral-300 dark:bg-neutral-700'
                                  }`}
                                >
                                  <span
                                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                                      isEffectiveActive
                                        ? 'translate-x-4'
                                        : 'translate-x-0'
                                    }`}
                                  />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </AdminShell>
  );
}
