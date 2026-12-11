'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Modal, Pagination } from '@/components/ui';
import { useToast } from '@/lib/hooks/useToast';
import { adminReviewsService, AdminReviewItem } from '@/services/reviews.service';
import {
  Star,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  RefreshCw,
  Globe,
  Lock,
  MessageSquare,
  AlertCircle,
  AlertTriangle,
  EyeOff,
  User,
  Smartphone,
  Calendar,
  X,
  Users,
  RotateCcw,
} from 'lucide-react';

const PAGE_LIMIT = 15;

export default function AdminReviewsPage() {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [reviews, setReviews] = useState<AdminReviewItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [ratingFilter, setRatingFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [summary, setSummary] = useState<{ approvedCount: number; pendingCount: number }>({
    approvedCount: 0,
    pendingCount: 0,
  });

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchSubmitting, setIsBatchSubmitting] = useState<boolean>(false);
  const [quickUpdatingId, setQuickUpdatingId] = useState<string | null>(null);

  const [selectedReview, setSelectedReview] = useState<AdminReviewItem | null>(null);
  const [actionType, setActionType] = useState<'APPROVED' | 'REJECTED' | 'PENDING' | null>(null);
  const [moderatorNote, setModeratorNote] = useState<string>('');
  const [isSubmittingAction, setIsSubmittingAction] = useState<boolean>(false);

  useEffect(() => {
    if (searchQuery === debouncedSearch) return;
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, debouncedSearch]);

  const loadReviews = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await adminReviewsService.getReviews({
        page,
        limit: PAGE_LIMIT,
        status: statusFilter,
        rating: ratingFilter !== 'ALL' ? Number(ratingFilter) : undefined,
        search: debouncedSearch.trim() || undefined,
      });
      setReviews(res.data || []);
      setTotalPages(res.pagination?.totalPages || 1);
      setTotalCount(res.pagination?.total ?? 0);
      if (res.summary) {
        setSummary(res.summary);
      }
      setSelectedIds([]);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Impossible de charger la liste des avis.';
      setErrorMessage(msg);
      toastRef.current.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter, ratingFilter, debouncedSearch]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() || statusFilter !== 'ALL' || ratingFilter !== 'ALL',
  );

  const handleResetFilters = () => {
    setStatusFilter('ALL');
    setRatingFilter('ALL');
    setSearchQuery('');
    setDebouncedSearch('');
    setPage(1);
  };

  const handleToggleSelectReview = (review: AdminReviewItem) => {
    if (!review.isPublicationAuthorized) return;

    setSelectedIds((prev) => {
      if (prev.includes(review.id)) {
        return prev.filter((id) => id !== review.id);
      }

      const sameAuthorConflictId = review.authorKey
        ? prev.find((id) => {
            const existing = reviews.find((item) => item.id === id);
            return existing?.authorKey && existing.authorKey === review.authorKey;
          })
        : undefined;

      if (sameAuthorConflictId) {
        toastRef.current.info(
          'Un autre avis de la même personne était coché : la sélection a été basculée sur celui-ci.',
        );
        return [...prev.filter((id) => id !== sameAuthorConflictId), review.id];
      }

      return [...prev, review.id];
    });
  };

  const handleQuickVisibilityChange = async (
    review: AdminReviewItem,
    targetStatus: 'APPROVED' | 'PENDING',
  ) => {
    setQuickUpdatingId(review.id);
    try {
      const res = await adminReviewsService.moderateReview(review.id, targetStatus);
      const replacedCount = res.replacedReviewIds?.length ?? 0;
      if (targetStatus === 'APPROVED') {
        toastRef.current.success(
          replacedCount > 0
            ? 'Avis affiché sur app-kanto. Le précédent avis de cet auteur a été retiré automatiquement.'
            : 'Avis affiché sur app-kanto.gastsar.fr.',
        );
      } else {
        toastRef.current.success(
          'Avis retiré de app-kanto.gastsar.fr (remis en attente).',
        );
      }
      await loadReviews();
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Erreur lors de la mise à jour de l’avis.',
      );
    } finally {
      setQuickUpdatingId(null);
    }
  };

  const handleBatchVisibility = async (targetStatus: 'APPROVED' | 'PENDING') => {
    if (selectedIds.length === 0) return;

    setIsBatchSubmitting(true);
    try {
      const res = await adminReviewsService.batchModerateReviews(selectedIds, targetStatus);
      const replacedCount = res.replacedReviewIds?.length ?? 0;
      if (targetStatus === 'APPROVED') {
        toastRef.current.success(
          replacedCount > 0
            ? `${res.updatedCount} avis affiché(s) sur app-kanto (${replacedCount} doublon(s) auteur remplacé(s)).`
            : `${res.updatedCount} avis affiché(s) sur app-kanto.gastsar.fr.`,
        );
      } else {
        toastRef.current.success(`${res.updatedCount} avis retiré(s) de app-kanto.gastsar.fr.`);
      }
      setSelectedIds([]);
      await loadReviews();
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Impossible de mettre à jour la sélection.',
      );
    } finally {
      setIsBatchSubmitting(false);
    }
  };

  const handleFilterByAuthor = (rev: AdminReviewItem) => {
    const query =
      rev.user?.email || rev.authorEmail || rev.user?.name || rev.authorName || '';
    if (!query) return;
    setStatusFilter('ALL');
    setRatingFilter('ALL');
    setSearchQuery(query);
    setDebouncedSearch(query);
    setPage(1);
  };

  const handleOpenModerationModal = (
    review: AdminReviewItem,
    action: 'APPROVED' | 'REJECTED' | 'PENDING',
  ) => {
    setSelectedReview(review);
    setActionType(action);
    setModeratorNote(review.moderatorNote || '');
  };

  const handleConfirmModeration = async () => {
    if (!selectedReview || !actionType) return;

    setIsSubmittingAction(true);
    try {
      const res = await adminReviewsService.moderateReview(
        selectedReview.id,
        actionType,
        moderatorNote.trim() || undefined,
      );

      const replacedCount = res.replacedReviewIds?.length ?? 0;
      toastRef.current.success(
        actionType === 'APPROVED'
          ? replacedCount > 0
            ? 'Avis affiché sur app-kanto. Le précédent avis du même auteur a été retiré automatiquement.'
            : 'L’avis a été approuvé et est désormais visible sur app-kanto.gastsar.fr.'
          : actionType === 'REJECTED'
          ? 'L’avis a été rejeté avec note interne.'
          : 'Le statut de l’avis a été mis à jour.',
      );

      setSelectedReview(null);
      setActionType(null);
      setModeratorNote('');
      await loadReviews();
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Erreur lors de la modération de l’avis.',
      );
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const renderStars = (rating: number) => (
    <div className="flex items-center gap-0.5 text-amber-500" aria-label={`${rating} sur 5 étoiles`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          size={14}
          className={
            s <= rating ? 'fill-amber-500 text-amber-500' : 'text-[var(--text-subtle)] opacity-40 fill-none'
          }
        />
      ))}
    </div>
  );

  const getStatusBadge = (status: string, isAuthorized: boolean) => {
    if (!isAuthorized) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)]">
          <Lock size={11} />
          Usage interne
        </span>
      );
    }

    switch (status) {
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 size={11} />
            Publié sur le portail
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
            <Clock size={11} />
            En attente
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
            <XCircle size={11} />
            Refusé
          </span>
        );
      case 'WITHDRAWN':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-subtle)]">
            <EyeOff size={11} />
            Retiré par l’auteur
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)]">
            {status}
          </span>
        );
    }
  };

  return (
    <AdminShell>
      <div className="space-y-5 pb-8">
        <PageHeader
          title="Avis & Témoignages"
          description="Sélectionnez les avis publiables sur app-kanto.gastsar.fr en garantissant au plus un avis affiché par auteur."
          badge={
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] tabular-nums">
              {totalCount} {totalCount > 1 ? 'avis' : 'avis'}
            </span>
          }
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadReviews()}
              disabled={isLoading}
              leftIcon={<RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />}
            >
              Actualiser
            </Button>
          }
        />

        {/* Synthèse & Raccourcis d'état */}
        <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={statusFilter === 'APPROVED'}
              onClick={() => {
                setStatusFilter(statusFilter === 'APPROVED' ? 'ALL' : 'APPROVED');
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                statusFilter === 'APPROVED'
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/15'
              }`}
            >
              <Globe size={13} />
              <span>{summary.approvedCount} affiché(s) sur app-kanto</span>
            </button>

            <button
              type="button"
              aria-pressed={statusFilter === 'PENDING'}
              onClick={() => {
                setStatusFilter(statusFilter === 'PENDING' ? 'ALL' : 'PENDING');
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                statusFilter === 'PENDING'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 hover:bg-amber-500/15'
              }`}
            >
              <Clock size={13} />
              <span>{summary.pendingCount} en attente</span>
            </button>

            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setDebouncedSearch('');
                  setPage(1);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--input-bg)] border border-[var(--card-border)] text-[var(--foreground)] hover:bg-[var(--card-hover)]"
              >
                <span>Filtre : « {searchQuery} »</span>
                <X size={12} />
              </button>
            )}
          </div>

          <p className="text-xs text-[var(--text-muted)]">
            Anti-doublon : 1 seul avis affiché par auteur (l’historique complet reste conservé).
          </p>
        </div>

        {/* Barre de filtres */}
        <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher par texte, nom ou e-mail..."
              aria-label="Rechercher un avis"
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder-[var(--text-subtle)] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="md:col-span-7 flex flex-wrap sm:flex-nowrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filtrer par statut de modération"
              className="flex-1 min-w-[150px] px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)] cursor-pointer"
            >
              <option value="ALL">Tous les statuts</option>
              <option value="PENDING">En attente de modération</option>
              <option value="APPROVED">Publiés sur le portail</option>
              <option value="NOT_AUTHORIZED">Usage interne uniquement</option>
              <option value="REJECTED">Refusés</option>
              <option value="WITHDRAWN">Retirés par l’auteur</option>
            </select>

            <select
              value={ratingFilter}
              onChange={(e) => {
                setRatingFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filtrer par note"
              className="flex-1 min-w-[140px] px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)] cursor-pointer"
            >
              <option value="ALL">Toutes les notes</option>
              <option value="5">5 étoiles</option>
              <option value="4">4 étoiles</option>
              <option value="3">3 étoiles</option>
              <option value="2">2 étoiles</option>
              <option value="1">1 étoile</option>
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

        {/* Liste des avis */}
        {isLoading ? (
          <div className="p-12 text-center rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-2">
            <RefreshCw size={22} className="animate-spin mx-auto text-[var(--accent)]" />
            <p className="text-xs text-[var(--text-muted)]">
              Chargement des avis et des statuts de modération...
            </p>
          </div>
        ) : errorMessage ? (
          <div className="p-8 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-3">
            <AlertTriangle size={28} className="mx-auto text-red-500" />
            <div>
              <p className="text-sm font-semibold text-[var(--foreground)]">
                Impossible de charger les avis
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">{errorMessage}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadReviews()}>
              Réessayer
            </Button>
          </div>
        ) : reviews.length === 0 ? (
          <div className="p-12 text-center rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-3">
            <MessageSquare size={28} className="mx-auto text-[var(--text-subtle)]" />
            <div>
              <p className="text-sm font-semibold text-[var(--foreground)]">
                Aucun avis trouvé
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {hasActiveFilters
                  ? 'Aucun témoignage ne correspond aux critères sélectionnés.'
                  : 'Aucun avis utilisateur enregistré pour le moment.'}
              </p>
            </div>
            {hasActiveFilters && (
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                Effacer les filtres
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {selectedIds.length > 0 && (
              <div className="p-3.5 rounded-xl border border-[var(--accent)] bg-[var(--accent-light)] flex flex-wrap items-center justify-between gap-3 sticky top-3 z-20 shadow-sm">
                <div className="text-xs font-semibold text-[var(--accent-text)]">
                  {selectedIds.length} avis sélectionné(s) pour app-kanto.gastsar.fr
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void handleBatchVisibility('APPROVED')}
                    isLoading={isBatchSubmitting}
                    disabled={isBatchSubmitting}
                    leftIcon={<CheckCircle2 size={13} />}
                  >
                    Afficher sur app-kanto ({selectedIds.length})
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleBatchVisibility('PENDING')}
                    disabled={isBatchSubmitting}
                    leftIcon={<EyeOff size={13} />}
                  >
                    Retirer de l’affichage
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedIds([])}
                    disabled={isBatchSubmitting}
                  >
                    Désélectionner
                  </Button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5">
              {reviews.map((rev) => {
                const authorDisplay = rev.user?.name || rev.authorName || 'Visiteur';
                const authorEmail = rev.user?.email || rev.authorEmail || 'Non communiqué';
                const isChecked = selectedIds.includes(rev.id);
                const hasMultipleFromAuthor = (rev.authorTotalReviews ?? 1) > 1;
                const anotherApprovedExists =
                  (rev.authorApprovedReviewsCount ?? 0) > 0 &&
                  rev.moderationStatus !== 'APPROVED';
                const isRowBusy = quickUpdatingId === rev.id || isBatchSubmitting;

                return (
                  <div
                    key={rev.id}
                    className={`p-4 sm:p-5 rounded-xl border transition-colors space-y-3.5 bg-[var(--card)] ${
                      isChecked
                        ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                        : rev.moderationStatus === 'APPROVED'
                        ? 'border-emerald-500/35'
                        : 'border-[var(--card-border)]'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={!rev.isPublicationAuthorized || isRowBusy}
                          onChange={() => handleToggleSelectReview(rev)}
                          aria-label={`Sélectionner l’avis de ${authorDisplay}`}
                          title={
                            rev.isPublicationAuthorized
                              ? 'Sélectionner cet avis pour app-kanto'
                              : 'Non sélectionnable : publication publique non autorisée'
                          }
                          className="mt-1 h-4 w-4 rounded border-[var(--input-border)] accent-[var(--accent)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        />

                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {renderStars(rev.rating)}
                            <span className="text-xs font-bold text-[var(--foreground)] tabular-nums">
                              {rev.rating} / 5
                            </span>
                            {getStatusBadge(
                              rev.moderationStatus,
                              rev.isPublicationAuthorized,
                            )}
                            {hasMultipleFromAuthor && (
                              <button
                                type="button"
                                onClick={() => handleFilterByAuthor(rev)}
                                title="Filtrer tous les avis de cet auteur"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--accent-light)] text-[var(--accent-text)] border border-[var(--accent)]/25 hover:opacity-90 cursor-pointer"
                              >
                                <Users size={11} />
                                <span>{rev.authorTotalReviews} avis de cet auteur</span>
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                            <span className="inline-flex items-center gap-1 font-medium text-[var(--foreground)]">
                              <User size={12} className="text-[var(--text-subtle)]" />
                              {authorDisplay} ({authorEmail})
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Calendar size={12} className="text-[var(--text-subtle)]" />
                              {new Date(rev.createdAt).toLocaleDateString('fr-FR', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {rev.appVersion && (
                              <span className="inline-flex items-center gap-1">
                                <Smartphone size={12} className="text-[var(--text-subtle)]" />
                                v{rev.appVersion} {rev.platform ? `(${rev.platform})` : ''}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-xs shrink-0 self-start">
                        {rev.isPublicationAuthorized ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                            <Globe size={12} />
                            <span>
                              Affichage public :{' '}
                              <strong>{rev.publicDisplayName || 'Anonyme'}</strong>
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--input-bg)] border border-[var(--card-border)] text-[var(--text-subtle)]">
                            <Lock size={12} />
                            <span>Usage interne seulement</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {anotherApprovedExists && (
                      <div className="text-xs px-3 py-2 rounded-lg border border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300">
                        Un autre avis de cette personne est déjà publié sur app-kanto :
                        afficher celui-ci remplacera automatiquement le précédent.
                      </div>
                    )}

                    <div className="p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]">
                      <p className="text-sm text-[var(--foreground)] whitespace-pre-wrap leading-relaxed">
                        {rev.comment}
                      </p>
                    </div>

                    {rev.moderatorNote && (
                      <div className="text-xs p-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-300 flex items-start gap-2">
                        <AlertCircle size={14} className="mt-0.5 shrink-0" />
                        <div>
                          <strong>Note interne :</strong> {rev.moderatorNote}
                          {rev.moderatedBy && ` (par ${rev.moderatedBy})`}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[var(--card-border)]">
                      <span className="text-[11px] text-[var(--text-subtle)]">
                        La note et le texte soumis par l’utilisateur sont immuables.
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {rev.isPublicationAuthorized && rev.moderationStatus !== 'APPROVED' && (
                          <Button
                            variant="primary"
                            size="sm"
                            isLoading={quickUpdatingId === rev.id}
                            disabled={isRowBusy}
                            onClick={() => void handleQuickVisibilityChange(rev, 'APPROVED')}
                            leftIcon={<CheckCircle2 size={13} />}
                          >
                            Afficher sur app-kanto
                          </Button>
                        )}

                        {rev.moderationStatus === 'APPROVED' && (
                          <Button
                            variant="outline"
                            size="sm"
                            isLoading={quickUpdatingId === rev.id}
                            disabled={isRowBusy}
                            onClick={() => void handleQuickVisibilityChange(rev, 'PENDING')}
                            leftIcon={<EyeOff size={13} />}
                          >
                            Retirer d’app-kanto
                          </Button>
                        )}

                        {rev.moderationStatus !== 'REJECTED' && (
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={isRowBusy}
                            onClick={() => handleOpenModerationModal(rev, 'REJECTED')}
                            leftIcon={<XCircle size={13} />}
                          >
                            Refuser
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalCount={totalCount}
              pageSize={PAGE_LIMIT}
              onPageChange={setPage}
              isLoading={isLoading}
              itemLabel="avis"
            />
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(selectedReview && actionType)}
        onClose={() => {
          if (!isSubmittingAction) {
            setSelectedReview(null);
            setActionType(null);
          }
        }}
        title={
          actionType === 'APPROVED'
            ? 'Approuver la publication publique'
            : 'Refuser la publication de l’avis'
        }
        subtitle={
          selectedReview
            ? actionType === 'APPROVED'
              ? `Apparaîtra sur app-kanto avec la mention : ${selectedReview.publicDisplayName || 'Membre'}`
              : 'Cet avis restera archivé en base pour consultation interne uniquement.'
            : undefined
        }
        maxWidth="lg"
        footer={
          <div className="flex justify-end gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedReview(null);
                setActionType(null);
              }}
              disabled={isSubmittingAction}
            >
              Annuler
            </Button>
            <Button
              variant={actionType === 'APPROVED' ? 'primary' : 'danger'}
              size="sm"
              onClick={() => void handleConfirmModeration()}
              isLoading={isSubmittingAction}
              disabled={isSubmittingAction}
            >
              Confirmer la décision
            </Button>
          </div>
        }
      >
        {selectedReview && (
          <div className="space-y-4">
            <div className="p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-[var(--foreground)]">
                {renderStars(selectedReview.rating)}
                <span>({selectedReview.rating}/5)</span>
              </div>
              <p className="text-[var(--text-muted)] italic line-clamp-3">
                « {selectedReview.comment} »
              </p>
            </div>

            <div>
              <label
                htmlFor="review-moderator-note"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
              >
                Motif ou note interne du modérateur (facultatif)
              </label>
              <textarea
                id="review-moderator-note"
                value={moderatorNote}
                onChange={(e) => setModeratorNote(e.target.value)}
                placeholder="Ex. Témoignage authentique validé / Propos hors sujet..."
                rows={3}
                className="w-full p-2.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder-[var(--text-subtle)] outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>
        )}
      </Modal>
    </AdminShell>
  );
}
