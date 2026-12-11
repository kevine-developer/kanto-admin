'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Pagination } from '@/components/ui';
import { useToast } from '@/lib/hooks/useToast';
import {
  adminReferralService,
  ReferralAdminOverview,
  AdminReferralItem,
  ReferralConfig,
} from '@/services/referral.service';
import {
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  Search,
  RefreshCw,
  Sliders,
  AlertTriangle,
  Save,
  RotateCcw,
} from 'lucide-react';

type Tab = 'list' | 'config';
const PAGE_LIMIT = 15;

function getReferralStatusMeta(status: AdminReferralItem['status']): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'COMPLETED':
      return {
        label: 'Validé',
        className:
          'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
      };
    case 'PENDING':
      return {
        label: 'En attente',
        className:
          'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
      };
    case 'REJECTED':
      return {
        label: 'Refusé',
        className: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
      };
    default:
      return {
        label: 'Expiré',
        className:
          'bg-[var(--input-bg)] text-[var(--text-subtle)] border-[var(--card-border)]',
      };
  }
}

export default function ReferralsAdminPage() {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [activeTab, setActiveTab] = useState<Tab>('list');
  const [overview, setOverview] = useState<ReferralAdminOverview | null>(null);
  const [referrals, setReferrals] = useState<AdminReferralItem[]>([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    totalPages: 1,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [configForm, setConfigForm] = useState<Partial<ReferralConfig>>({});
  const [isSavingConfig, setIsSavingConfig] = useState(false);

  useEffect(() => {
    if (searchQuery === debouncedSearch) return;
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, debouncedSearch]);

  const fetchOverview = useCallback(async () => {
    const data = await adminReferralService.getOverview();
    setOverview(data);
    if (data.config) {
      setConfigForm(data.config);
    }
  }, []);

  const fetchList = useCallback(
    async (targetPage = page) => {
      const res = await adminReferralService.getList({
        page: targetPage,
        limit: PAGE_LIMIT,
        status: statusFilter,
        search: debouncedSearch.trim() || undefined,
      });
      setReferrals(res.items || []);
      setPagination(
        res.pagination || {
          total: 0,
          page: targetPage,
          limit: PAGE_LIMIT,
          totalPages: 1,
        },
      );
    },
    [page, statusFilter, debouncedSearch],
  );

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await Promise.all([fetchOverview(), fetchList(1)]);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de charger les données de parrainage.';
      setErrorMessage(msg);
      toastRef.current.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [fetchOverview, fetchList]);

  // Chargement initial de l'aperçu
  useEffect(() => {
    void fetchOverview().catch((err: unknown) => {
      const msg =
        err instanceof Error ? err.message : 'Erreur chargement aperçu parrainage.';
      toastRef.current.error(msg);
    });
  }, [fetchOverview]);

  // Chargement de la liste sur changement de filtre / page / recherche
  useEffect(() => {
    let active = true;
    const run = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        await fetchList(page);
      } catch (err: unknown) {
        if (!active) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Impossible de charger la liste des parrainages.';
        setErrorMessage(msg);
        toastRef.current.error(msg);
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [fetchList, page]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setErrorMessage(null);
    try {
      await Promise.all([fetchOverview(), fetchList(page)]);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Impossible d’actualiser les données.';
      setErrorMessage(msg);
      toastRef.current.error(msg);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingConfig(true);
    try {
      const updated = await adminReferralService.updateConfig({
        isEnabled: configForm.isEnabled,
        referrerXp: configForm.referrerXp,
        referrerCoins: configForm.referrerCoins,
        refereeXp: configForm.refereeXp,
        refereeCoins: configForm.refereeCoins,
        maxRewardsPerReferrer: configForm.maxRewardsPerReferrer,
        requireFirstActivity: configForm.requireFirstActivity,
        welcomeMessageFr: configForm.welcomeMessageFr,
        welcomeMessageMg: configForm.welcomeMessageMg,
      });
      setConfigForm(updated);
      await fetchOverview();
      toastRef.current.success(
        'Configuration du programme de parrainage enregistrée.',
      );
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la mise à jour de la configuration.',
      );
    } finally {
      setIsSavingConfig(false);
    }
  };

  const hasActiveFilters = Boolean(searchQuery.trim() || statusFilter !== 'ALL');

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setPage(1);
  };

  const metrics = overview?.metrics || {
    totalCodes: 0,
    totalClicks: 0,
    totalReferrals: 0,
    pendingCount: 0,
    completedCount: 0,
    rejectedCount: 0,
    conversionRate: 0,
    totalXpDistributed: 0,
    totalCoinsDistributed: 0,
  };

  const isProgramEnabled = configForm.isEnabled ?? overview?.config?.isEnabled ?? true;

  return (
    <AdminShell>
      <div className="space-y-5 pb-8">
        <PageHeader
          title="Parrainage & Filleuls"
          description="Supervision des invitations communautaires, suivi de l’acquisition et règles de récompense."
          badge={
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                isProgramEnabled
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20'
              }`}
            >
              {isProgramEnabled ? 'Programme actif' : 'Programme suspendu'}
            </span>
          }
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleRefresh()}
              disabled={isRefreshing || isLoading}
              leftIcon={
                <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
              }
            >
              Actualiser
            </Button>
          }
        />

        {/* Métriques clés */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Codes actifs
            </span>
            <p className="text-xl font-bold font-mono text-[var(--foreground)] mt-1 tabular-nums">
              {metrics.totalCodes}
            </p>
          </div>
          <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Clics liens
            </span>
            <p className="text-xl font-bold font-mono text-[var(--foreground)] mt-1 tabular-nums">
              {metrics.totalClicks}
            </p>
          </div>
          <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Inscriptions
            </span>
            <p className="text-xl font-bold font-mono text-[var(--foreground)] mt-1 tabular-nums">
              {metrics.totalReferrals}
            </p>
          </div>
          <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Validés
            </span>
            <p className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {metrics.completedCount}
            </p>
          </div>
          <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Conversion
            </span>
            <p className="text-xl font-bold font-mono text-[var(--foreground)] mt-1 tabular-nums">
              {metrics.conversionRate}%
            </p>
          </div>
          <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              XP distribués
            </span>
            <p className="text-xl font-bold font-mono text-[var(--accent-text)] mt-1 tabular-nums">
              +{metrics.totalXpDistributed}
            </p>
          </div>
        </div>

        {/* Onglets */}
        <div
          role="tablist"
          aria-label="Sections du parrainage"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'list'}
            onClick={() => setActiveTab('list')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
            style={{
              background: activeTab === 'list' ? 'var(--accent-light)' : 'var(--card)',
              borderColor:
                activeTab === 'list' ? 'var(--accent)' : 'var(--card-border)',
              color:
                activeTab === 'list' ? 'var(--accent-text)' : 'var(--text-muted)',
            }}
          >
            <Users size={14} />
            <span>Suivi des filleuls ({pagination.total})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'config'}
            onClick={() => setActiveTab('config')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
            style={{
              background: activeTab === 'config' ? 'var(--accent-light)' : 'var(--card)',
              borderColor:
                activeTab === 'config' ? 'var(--accent)' : 'var(--card-border)',
              color:
                activeTab === 'config' ? 'var(--accent-text)' : 'var(--text-muted)',
            }}
          >
            <Sliders size={14} />
            <span>Configuration & Récompenses</span>
          </button>
        </div>

        {activeTab === 'list' ? (
          <div className="space-y-4">
            {/* Barre de filtres */}
            <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1 sm:max-w-sm">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] pointer-events-none"
                />
                <input
                  type="text"
                  placeholder="Rechercher par code, parrain ou filleul..."
                  aria-label="Rechercher un parrainage"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder-[var(--text-subtle)] outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filtrer par statut de parrainage"
                  className="px-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)] cursor-pointer"
                >
                  <option value="ALL">Tous les statuts</option>
                  <option value="PENDING">En attente</option>
                  <option value="COMPLETED">Validés</option>
                  <option value="REJECTED">Refusés</option>
                  <option value="EXPIRED">Expirés</option>
                </select>

                {hasActiveFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleResetFilters}
                    leftIcon={<RotateCcw size={13} />}
                  >
                    Réinitialiser
                  </Button>
                )}
              </div>
            </div>

            {isLoading ? (
              <div className="p-10 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-2">
                <RefreshCw
                  size={20}
                  className="mx-auto animate-spin text-[var(--accent)]"
                />
                <p className="text-xs text-[var(--text-muted)]">
                  Chargement de l’historique des parrainages...
                </p>
              </div>
            ) : errorMessage ? (
              <div className="p-8 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-3">
                <AlertTriangle size={28} className="mx-auto text-red-500" />
                <div>
                  <p className="text-sm font-semibold text-[var(--foreground)]">
                    Impossible de charger les parrainages
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">{errorMessage}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void loadAll()}>
                  Réessayer
                </Button>
              </div>
            ) : referrals.length === 0 ? (
              <div className="p-10 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-3">
                <p className="text-sm font-semibold text-[var(--foreground)]">
                  Aucun parrainage trouvé
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {hasActiveFilters
                    ? 'Aucun résultat ne correspond aux critères sélectionnés.'
                    : 'Aucune invitation enregistrée pour le moment.'}
                </p>
                {hasActiveFilters && (
                  <Button variant="outline" size="sm" onClick={handleResetFilters}>
                    Effacer les filtres
                  </Button>
                )}
              </div>
            ) : (
              <>
                {/* Vue mobile (< md) */}
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {referrals.map((r) => {
                    const statusMeta = getReferralStatusMeta(r.status);
                    return (
                      <div
                        key={r.id}
                        className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[var(--accent-text)]">
                            {r.code}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium ${statusMeta.className}`}
                          >
                            {r.status === 'COMPLETED' && <CheckCircle2 size={10} />}
                            {r.status === 'PENDING' && <Clock size={10} />}
                            {r.status === 'REJECTED' && <XCircle size={10} />}
                            {statusMeta.label}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--card-border)]">
                          <div>
                            <span className="text-[10px] uppercase text-[var(--text-subtle)] block">
                              Parrain
                            </span>
                            <span className="font-medium text-[var(--foreground)]">
                              {r.referrer?.name || 'Inconnu'}
                            </span>
                            {r.referrerXpAwarded > 0 && (
                              <span className="block text-[11px] text-[var(--accent-text)] font-mono">
                                +{r.referrerXpAwarded} XP · +{r.referrerCoinsAwarded} Vola
                              </span>
                            )}
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-[var(--text-subtle)] block">
                              Filleul
                            </span>
                            <span className="font-medium text-[var(--foreground)]">
                              {r.referee?.name || 'Inconnu'}
                            </span>
                            {r.refereeXpAwarded > 0 && (
                              <span className="block text-[11px] text-emerald-600 dark:text-emerald-400 font-mono">
                                +{r.refereeXpAwarded} XP · +{r.refereeCoinsAwarded} Vola
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-[11px] text-[var(--text-subtle)] flex justify-between">
                          <span>
                            Inscrit le {new Date(r.createdAt).toLocaleDateString('fr-FR')}
                          </span>
                          {r.completedAt && (
                            <span>
                              Validé le {new Date(r.completedAt).toLocaleDateString('fr-FR')}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tableau tablette & bureau (md+) */}
                <div className="hidden md:block rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--card-border)] bg-[var(--input-bg)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                          <th className="py-3 px-4">Code</th>
                          <th className="py-3 px-4">Parrain</th>
                          <th className="py-3 px-4">Filleul</th>
                          <th className="py-3 px-4">Statut</th>
                          <th className="py-3 px-4 hidden lg:table-cell">Gains Parrain</th>
                          <th className="py-3 px-4 hidden lg:table-cell">Gains Filleul</th>
                          <th className="py-3 px-4">Inscription</th>
                          <th className="py-3 px-4 hidden xl:table-cell">Validation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--card-border)]">
                        {referrals.map((r) => {
                          const statusMeta = getReferralStatusMeta(r.status);
                          return (
                            <tr
                              key={r.id}
                              className="hover:bg-[var(--card-hover)] transition-colors"
                            >
                              <td className="py-3 px-4 font-mono font-semibold text-[var(--accent-text)] whitespace-nowrap">
                                {r.code}
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-medium text-[var(--foreground)]">
                                  {r.referrer?.name || 'Inconnu'}
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  {r.referrer?.email || ''}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-medium text-[var(--foreground)]">
                                  {r.referee?.name || 'Inconnu'}
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  {r.referee?.email || ''}
                                </div>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium ${statusMeta.className}`}
                                >
                                  {r.status === 'COMPLETED' && <CheckCircle2 size={10} />}
                                  {r.status === 'PENDING' && <Clock size={10} />}
                                  {r.status === 'REJECTED' && <XCircle size={10} />}
                                  {statusMeta.label}
                                </span>
                              </td>
                              <td className="py-3 px-4 hidden lg:table-cell whitespace-nowrap tabular-nums">
                                {r.referrerXpAwarded > 0 ? (
                                  <span className="font-semibold text-[var(--accent-text)]">
                                    +{r.referrerXpAwarded} XP (+{r.referrerCoinsAwarded} Vola)
                                  </span>
                                ) : (
                                  <span className="text-[var(--text-subtle)]">—</span>
                                )}
                              </td>
                              <td className="py-3 px-4 hidden lg:table-cell whitespace-nowrap tabular-nums">
                                {r.refereeXpAwarded > 0 ? (
                                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                    +{r.refereeXpAwarded} XP (+{r.refereeCoinsAwarded} Vola)
                                  </span>
                                ) : (
                                  <span className="text-[var(--text-subtle)]">—</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                                {new Date(r.createdAt).toLocaleDateString('fr-FR', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </td>
                              <td className="py-3 px-4 hidden xl:table-cell text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                                {r.completedAt
                                  ? new Date(r.completedAt).toLocaleDateString('fr-FR', {
                                      day: 'numeric',
                                      month: 'short',
                                      year: 'numeric',
                                    })
                                  : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <Pagination
                  currentPage={pagination.page}
                  totalPages={pagination.totalPages}
                  totalCount={pagination.total}
                  pageSize={PAGE_LIMIT}
                  onPageChange={setPage}
                  isLoading={isLoading}
                  itemLabel="parrainages"
                />
              </>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleSaveConfig}
            className="max-w-3xl rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5 sm:p-6 space-y-5"
          >
            <div>
              <h3 className="text-base font-semibold text-[var(--foreground)]">
                Règles et récompenses du parrainage
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Ajustez les dotations en XP/Vola, les messages d’accueil et les garde-fous
                anti-fraude sans redémarrage serveur.
              </p>
            </div>

            <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--input-bg)]">
              <div>
                <div className="text-xs font-semibold text-[var(--foreground)]">
                  Statut du programme
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Active ou suspend la création et la réclamation de nouveaux codes.
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  aria-label="Activer le programme de parrainage"
                  checked={configForm.isEnabled ?? true}
                  onChange={(e) =>
                    setConfigForm((prev) => ({ ...prev, isEnabled: e.target.checked }))
                  }
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-[var(--card-border)] rounded-full peer peer-checked:bg-[var(--accent)] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="referrer-xp"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1"
                >
                  XP attribués au parrain
                </label>
                <input
                  id="referrer-xp"
                  type="number"
                  min={0}
                  max={10000}
                  value={configForm.referrerXp ?? 250}
                  onChange={(e) =>
                    setConfigForm((prev) => ({
                      ...prev,
                      referrerXp: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="referrer-coins"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1"
                >
                  Vola attribués au parrain
                </label>
                <input
                  id="referrer-coins"
                  type="number"
                  min={0}
                  max={5000}
                  value={configForm.referrerCoins ?? 50}
                  onChange={(e) =>
                    setConfigForm((prev) => ({
                      ...prev,
                      referrerCoins: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="referee-xp"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1"
                >
                  XP de bienvenue offerts au filleul
                </label>
                <input
                  id="referee-xp"
                  type="number"
                  min={0}
                  max={10000}
                  value={configForm.refereeXp ?? 100}
                  onChange={(e) =>
                    setConfigForm((prev) => ({
                      ...prev,
                      refereeXp: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="referee-coins"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1"
                >
                  Vola de bienvenue offerts au filleul
                </label>
                <input
                  id="referee-coins"
                  type="number"
                  min={0}
                  max={5000}
                  value={configForm.refereeCoins ?? 20}
                  onChange={(e) =>
                    setConfigForm((prev) => ({
                      ...prev,
                      refereeCoins: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="max-rewards"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1"
                >
                  Plafond annuel/total récompensé par parrain
                </label>
                <input
                  id="max-rewards"
                  type="number"
                  min={1}
                  max={500}
                  value={configForm.maxRewardsPerReferrer ?? 20}
                  onChange={(e) =>
                    setConfigForm((prev) => ({
                      ...prev,
                      maxRewardsPerReferrer: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
                  required
                />
                <span className="text-[11px] text-[var(--text-subtle)] mt-1 block">
                  Au-delà de ce seuil, les filleuls restent enregistrés sans récompense
                  supplémentaire.
                </span>
              </div>

              <div>
                <span className="block text-xs font-medium text-[var(--text-muted)] mb-2">
                  Condition de validation
                </span>
                <label
                  htmlFor="requireFirstActivity"
                  className="flex items-start gap-2.5 p-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    id="requireFirstActivity"
                    checked={configForm.requireFirstActivity ?? true}
                    onChange={(e) =>
                      setConfigForm((prev) => ({
                        ...prev,
                        requireFirstActivity: e.target.checked,
                      }))
                    }
                    className="mt-0.5 rounded accent-[var(--accent)]"
                  />
                  <span className="text-xs text-[var(--foreground)]">
                    Exiger une première activité (lecture ou quiz) avant déblocage des gains
                  </span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="welcome-msg-fr"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1"
                >
                  Message d’accueil (Français)
                </label>
                <input
                  id="welcome-msg-fr"
                  type="text"
                  value={configForm.welcomeMessageFr || ''}
                  onChange={(e) =>
                    setConfigForm((prev) => ({
                      ...prev,
                      welcomeMessageFr: e.target.value,
                    }))
                  }
                  placeholder="Ex. Bienvenue sur Kanto MG !"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <label
                  htmlFor="welcome-msg-mg"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1"
                >
                  Hafatra fandraisana (Malagasy)
                </label>
                <input
                  id="welcome-msg-mg"
                  type="text"
                  value={configForm.welcomeMessageMg || ''}
                  onChange={(e) =>
                    setConfigForm((prev) => ({
                      ...prev,
                      welcomeMessageMg: e.target.value,
                    }))
                  }
                  placeholder="Oh. Tonga soa eto amin'ny Kanto MG !"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--card-border)] flex justify-end">
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isSavingConfig}
                leftIcon={<Save size={14} />}
              >
                Enregistrer la configuration
              </Button>
            </div>
          </form>
        )}
      </div>
    </AdminShell>
  );
}
