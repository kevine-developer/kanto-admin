'use client';

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2, Search } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/lib/hooks/useToast';
import { EventWizardModal } from '@/components/events/EventWizardModal';
import { EventParticipantsModal } from '@/components/events/EventParticipantsModal';
import { EventTicketsModal } from '@/components/events/EventTicketsModal';
import {
  eventsAdminService,
  EventAdminItem,
  EventAdminOverview,
  EventCategory,
  EventStatus,
} from '@/services/events.service';

const STATUS_LABELS: Record<EventStatus, { label: string; tone: 'accent' | 'danger' | 'warning' | 'neutral' }> = {
  ACTIVE: { label: 'En cours', tone: 'accent' },
  PUBLISHED: { label: 'Publié', tone: 'accent' },
  SCHEDULED: { label: 'Programmé', tone: 'neutral' },
  DRAFT: { label: 'Brouillon', tone: 'warning' },
  SUSPENDED: { label: 'Suspendu', tone: 'warning' },
  COMPLETED: { label: 'Terminé', tone: 'neutral' },
  CANCELLED: { label: 'Annulé', tone: 'danger' },
  ARCHIVED: { label: 'Archivé', tone: 'neutral' },
};

const CATEGORY_LABELS: Record<EventCategory, string> = {
  CULTURE: 'Culture',
  CHALLENGE: 'Défi',
  REWARD: 'Récompense',
  COMMUNITY: 'Communauté',
  SEASONAL: 'Saisonnier',
  SPECIAL: 'Spécial',
};

function getStatusClasses(tone: 'accent' | 'danger' | 'warning' | 'neutral'): string {
  if (tone === 'accent') {
    return 'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent-border)]';
  }
  if (tone === 'danger') {
    return 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25';
  }
  if (tone === 'warning') {
    return 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25';
  }
  return 'bg-[var(--input-bg)] text-[var(--foreground)] border-[var(--card-border)]';
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatRewardLabel(reward: NonNullable<EventAdminItem['rewards']>[number]): string {
  if (reward.rewardType === 'XP') return `+${reward.amount} XP`;
  if (reward.rewardType === 'COINS') return `+${reward.amount} Vola`;
  return reward.titleFr;
}

function EventsAdminPageContent() {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [overview, setOverview] = useState<EventAdminOverview | null>(null);
  const [events, setEvents] = useState<EventAdminItem[]>([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isOverviewLoading, setIsOverviewLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  useEffect(() => {
    if (search === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPagination((p) => ({ ...p, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  // Modales
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventAdminItem | null>(null);
  const [isParticipantsModalOpen, setIsParticipantsModalOpen] = useState(false);
  const [selectedEventForParticipants, setSelectedEventForParticipants] =
    useState<EventAdminItem | null>(null);
  const [isTicketsModalOpen, setIsTicketsModalOpen] = useState(false);
  const [selectedEventForTickets, setSelectedEventForTickets] =
    useState<EventAdminItem | null>(null);

  const [statusModalEvent, setStatusModalEvent] = useState<EventAdminItem | null>(null);
  const [targetStatus, setTargetStatus] = useState<EventStatus | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isStatusUpdating, setIsStatusUpdating] = useState(false);

  const [deleteModalEvent, setDeleteModalEvent] = useState<EventAdminItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      setIsOverviewLoading(true);
      const data = await eventsAdminService.getOverview();
      setOverview(data);
    } catch (err: unknown) {
      console.error('Erreur chargement overview:', err);
    } finally {
      setIsOverviewLoading(false);
    }
  }, []);

  const loadEvents = useCallback(async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const res = await eventsAdminService.getEvents({
        page: pagination.page,
        limit: pagination.limit,
        status: statusFilter,
        category: categoryFilter,
        search: debouncedSearch.trim() || undefined,
      });
      setEvents(res.items || []);
      setPagination((prev) => ({
        ...prev,
        total: res.pagination?.total ?? 0,
        totalPages: res.pagination?.totalPages ?? 1,
      }));
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Impossible de charger la liste des événements.';
      setLoadError(msg);
      toastRef.current.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [pagination.page, pagination.limit, statusFilter, categoryFilter, debouncedSearch]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setIsFormModalOpen(true);
  };

  const searchParams = useSearchParams();
  const hasAutoCreatedRef = useRef(false);
  useEffect(() => {
    if (hasAutoCreatedRef.current) return;
    if (searchParams?.get('create') === 'true' || searchParams?.get('create') === '1') {
      hasAutoCreatedRef.current = true;
      openCreateModal();
    }
  }, [searchParams]);

  const handleConfirmStatusChange = async () => {
    if (!statusModalEvent || !targetStatus) return;
    try {
      setIsStatusUpdating(true);
      await eventsAdminService.updateStatus(
        statusModalEvent.id,
        targetStatus,
        targetStatus === 'CANCELLED' ? cancelReason.trim() : undefined,
      );
      toast.success(
        `Statut mis à jour : ${STATUS_LABELS[targetStatus]?.label || targetStatus}.`,
      );
      setStatusModalEvent(null);
      setTargetStatus(null);
      await Promise.all([loadEvents(), loadOverview()]);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Impossible de modifier le statut de l’événement.',
      );
    } finally {
      setIsStatusUpdating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteModalEvent) return;
    try {
      setIsDeleting(true);
      const res = await eventsAdminService.deleteEvent(deleteModalEvent.id);
      if (res.action === 'ARCHIVED') {
        toast.info(res.message);
      } else {
        toast.success(res.message);
      }
      setDeleteModalEvent(null);
      await Promise.all([loadEvents(), loadOverview()]);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Erreur lors de la suppression de l’événement.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const hasFilters = search.trim().length > 0 || statusFilter !== 'ALL' || categoryFilter !== 'ALL';
  const handleResetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setCategoryFilter('ALL');
    setPagination((p) => ({ ...p, page: 1 }));
  };

  return (
    <AdminShell>
      <div className="w-full space-y-5 pb-10">
        <PageHeader
          title="Événements & Défis Kanto MG"
          description="Cycle de vie, billetterie, récompenses et suivi en direct des participants."
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  loadOverview();
                  loadEvents();
                }}
                disabled={isLoading}
              >
                Actualiser
              </Button>
              <Button variant="primary" size="sm" onClick={openCreateModal}>
                Créer un événement
              </Button>
            </div>
          }
        />

        {/* 4 KPIs synthétiques responsive */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Événements</div>
            <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
              {isOverviewLoading ? '…' : overview?.metrics.totalEvents ?? 0}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              {overview?.metrics.activeCount ?? 0} actif(s) ·{' '}
              {overview?.metrics.scheduledCount ?? 0} programmé(s)
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Inscriptions réelles</div>
            <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
              {isOverviewLoading ? '…' : overview?.metrics.totalRegistrations ?? 0}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              Participants enregistrés
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Défis complétés</div>
            <div className="text-lg font-semibold font-mono text-[var(--accent-text)] mt-0.5">
              {isOverviewLoading ? '…' : overview?.metrics.completedParticipations ?? 0}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              Participations validées
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Récompenses remises</div>
            <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
              {isOverviewLoading ? '…' : overview?.metrics.totalRewardsDistributed ?? 0}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              XP, Vola &amp; Badges
            </div>
          </div>
        </div>

        {/* Barre de filtres */}
        <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_180px_190px_auto] gap-2.5 items-center">
          <div className="relative">
            <Search
              size={14}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
            />
            <input
              type="search"
              aria-label="Rechercher un événement par titre ou slug"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par titre ou slug…"
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <select
            aria-label="Filtrer par statut"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
          >
            <option value="ALL">Tous statuts</option>
            {Object.entries(STATUS_LABELS).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrer par catégorie"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
          >
            <option value="ALL">Toutes catégories</option>
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <Button variant="outline" size="sm" onClick={handleResetFilters}>
              Réinitialiser
            </Button>
          )}
        </div>

        {/* Liste des événements */}
        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
          {isLoading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
              <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
              <span>Chargement des événements…</span>
            </div>
          ) : loadError && events.length === 0 ? (
            <div className="py-14 px-4 text-center space-y-2">
              <p className="text-xs text-red-600 dark:text-red-400">{loadError}</p>
              <Button variant="outline" size="sm" onClick={loadEvents}>
                Réessayer
              </Button>
            </div>
          ) : events.length === 0 ? (
            <div className="py-16 px-4 text-center text-xs text-[var(--text-muted)]">
              {hasFilters
                ? 'Aucun événement ne correspond à ces critères.'
                : 'Aucun événement enregistré. Cliquez sur « Créer un événement » pour commencer.'}
            </div>
          ) : (
            <>
              {/* Mobile (< md) */}
              <div className="divide-y divide-[var(--card-border)] md:hidden">
                {events.map((item) => {
                  const statusMeta = STATUS_LABELS[item.status] || {
                    label: item.status,
                    tone: 'neutral' as const,
                  };
                  return (
                    <div key={item.id} className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getStatusClasses(
                            statusMeta.tone,
                          )}`}
                        >
                          {statusMeta.label}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {CATEGORY_LABELS[item.category] || item.category}
                        </span>
                      </div>

                      <div>
                        <div className="text-xs font-semibold text-[var(--foreground)]">
                          {item.titleFr}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">{item.titleMg}</div>
                      </div>

                      <div className="text-[11px] text-[var(--text-muted)]">
                        Du {formatDate(item.startDate)} au {formatDate(item.endDate)}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEventForParticipants(item);
                            setIsParticipantsModalOpen(true);
                          }}
                          className="font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                        >
                          {item.currentParticipantsCount}
                          {item.maxParticipants ? ` / ${item.maxParticipants}` : ''} participants
                        </button>

                        <div className="flex items-center gap-3">
                          {item.ticketingEnabled && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedEventForTickets(item);
                                setIsTicketsModalOpen(true);
                              }}
                              className="font-medium text-[var(--foreground)] hover:underline cursor-pointer"
                            >
                              Billets
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEvent(item);
                              setIsFormModalOpen(true);
                            }}
                            className="font-medium text-[var(--foreground)] hover:underline cursor-pointer"
                          >
                            Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteModalEvent(item)}
                            className="font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                          >
                            Supprimer
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tablette & Bureau (md+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)] font-semibold text-[11px]">
                      <th className="px-4 py-2.5">Événement</th>
                      <th className="px-4 py-2.5">Catégorie</th>
                      <th className="px-4 py-2.5">Période</th>
                      <th className="px-4 py-2.5">Statut</th>
                      <th className="px-4 py-2.5 text-center">Participants</th>
                      <th className="px-4 py-2.5">Récompenses</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--card-border)]">
                    {events.map((item) => {
                      const statusMeta = STATUS_LABELS[item.status] || {
                        label: item.status,
                        tone: 'neutral' as const,
                      };

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-[var(--card-hover)] transition-colors"
                        >
                          <td className="px-4 py-3 max-w-xs align-top">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-[var(--foreground)]">
                                {item.titleFr}
                              </span>
                              {item.isFeatured && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--accent-light)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                                  À la une
                                </span>
                              )}
                              {item.ticketingEnabled && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--input-bg)] text-[var(--foreground)] border border-[var(--card-border)]">
                                  Billetterie
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                              {item.titleMg}
                            </div>
                            <div className="text-[10px] font-mono text-[var(--text-subtle)] mt-0.5">
                              /{item.slug}
                            </div>
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap align-top">
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)]">
                              {CATEGORY_LABELS[item.category] || item.category}
                            </span>
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap align-top text-[11px]">
                            <div className="text-[var(--foreground)]">Du {formatDate(item.startDate)}</div>
                            <div className="text-[var(--text-muted)]">au {formatDate(item.endDate)}</div>
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap align-top">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${getStatusClasses(
                                statusMeta.tone,
                              )}`}
                            >
                              {statusMeta.label}
                            </span>
                          </td>

                          <td className="px-4 py-3 text-center whitespace-nowrap align-top">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedEventForParticipants(item);
                                setIsParticipantsModalOpen(true);
                              }}
                              className="px-2.5 py-1 rounded-md text-xs font-mono font-semibold border border-[var(--card-border)] bg-[var(--input-bg)] hover:bg-[var(--card-hover)] text-[var(--foreground)] cursor-pointer"
                            >
                              {item.currentParticipantsCount}
                              {item.maxParticipants ? ` / ${item.maxParticipants}` : ''}
                            </button>
                            {item.waitlistCount !== undefined && item.waitlistCount > 0 && (
                              <div className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">
                                {item.waitlistCount} en attente
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3 max-w-xs align-top">
                            {item.rewards && item.rewards.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {item.rewards.map((r) => (
                                  <span
                                    key={r.id}
                                    className="px-1.5 py-0.5 rounded text-[10px] font-mono border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)]"
                                  >
                                    {formatRewardLabel(r)}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11px] text-[var(--text-subtle)]">—</span>
                            )}
                          </td>

                          <td className="px-4 py-3 text-right whitespace-nowrap align-top">
                            <div className="inline-flex items-center gap-2">
                              {item.status === 'DRAFT' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStatusModalEvent(item);
                                    setTargetStatus('PUBLISHED');
                                    setCancelReason('');
                                  }}
                                  className="text-[11px] font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                                >
                                  Publier
                                </button>
                              )}
                              {item.status === 'PUBLISHED' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStatusModalEvent(item);
                                    setTargetStatus('ACTIVE');
                                    setCancelReason('');
                                  }}
                                  className="text-[11px] font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                                >
                                  Activer
                                </button>
                              )}
                              {item.status === 'ACTIVE' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStatusModalEvent(item);
                                    setTargetStatus('COMPLETED');
                                    setCancelReason('');
                                  }}
                                  className="text-[11px] font-medium text-[var(--foreground)] hover:underline cursor-pointer"
                                >
                                  Clôturer
                                </button>
                              )}
                              {item.ticketingEnabled && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEventForTickets(item);
                                    setIsTicketsModalOpen(true);
                                  }}
                                  className="text-[11px] font-medium text-[var(--foreground)] hover:underline cursor-pointer"
                                >
                                  Billets
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingEvent(item);
                                  setIsFormModalOpen(true);
                                }}
                                className="text-[11px] font-medium text-[var(--foreground)] hover:underline cursor-pointer"
                              >
                                Modifier
                              </button>
                              {item.status !== 'CANCELLED' && item.status !== 'COMPLETED' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStatusModalEvent(item);
                                    setTargetStatus('CANCELLED');
                                    setCancelReason('');
                                  }}
                                  className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                                >
                                  Annuler
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setDeleteModalEvent(item)}
                                className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                              >
                                Supprimer
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="px-4 pb-4">
                <Pagination
                  currentPage={pagination.page}
                  totalPages={pagination.totalPages}
                  totalCount={pagination.total}
                  pageSize={pagination.limit}
                  onPageChange={(nextPage) => setPagination((p) => ({ ...p, page: nextPage }))}
                  isLoading={isLoading}
                  itemLabel="événements"
                />
              </div>
            </>
          )}
        </div>

        {/* Activité récente */}
        {overview?.recentActivity && overview.recentActivity.length > 0 && (
          <section className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Inscriptions récentes
            </h2>
            <div className="divide-y divide-[var(--card-border)] text-xs">
              {overview.recentActivity.map((act) => (
                <div key={act.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-6 h-6 rounded-full bg-[var(--accent-light)] border border-[var(--accent-border)] flex items-center justify-center font-semibold text-[11px] text-[var(--accent-text)] shrink-0"
                    >
                      {act.userName.charAt(0).toUpperCase()}
                    </span>
                    <div className="truncate">
                      <span className="font-semibold text-[var(--foreground)]">{act.userName}</span>{' '}
                      <span className="text-[var(--text-muted)]">
                        s’est inscrit à « {act.eventTitle} »
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-[var(--text-muted)] whitespace-nowrap">
                    {new Date(act.registeredAt).toLocaleString('fr-FR', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {isParticipantsModalOpen && selectedEventForParticipants && (
          <EventParticipantsModal
            isOpen={isParticipantsModalOpen}
            onClose={() => setIsParticipantsModalOpen(false)}
            event={selectedEventForParticipants}
            onParticipantsUpdated={() => {
              loadEvents();
              loadOverview();
            }}
          />
        )}

        {isTicketsModalOpen && selectedEventForTickets && (
          <EventTicketsModal
            isOpen={isTicketsModalOpen}
            onClose={() => setIsTicketsModalOpen(false)}
            event={selectedEventForTickets}
          />
        )}

        {isFormModalOpen && (
          <EventWizardModal
            isOpen={isFormModalOpen}
            onClose={() => setIsFormModalOpen(false)}
            editingEvent={editingEvent}
            onSaved={() => {
              loadEvents();
              loadOverview();
            }}
          />
        )}

        {/* Modale Transition de statut / Annulation */}
        <Modal
          isOpen={statusModalEvent !== null && targetStatus !== null}
          onClose={() => {
            setStatusModalEvent(null);
            setTargetStatus(null);
          }}
          title={
            targetStatus === 'CANCELLED'
              ? 'Confirmer l’annulation'
              : `Passer au statut : ${targetStatus ? STATUS_LABELS[targetStatus]?.label || targetStatus : ''}`
          }
          subtitle={statusModalEvent ? statusModalEvent.titleFr : undefined}
          maxWidth="md"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setStatusModalEvent(null);
                  setTargetStatus(null);
                }}
              >
                Annuler
              </Button>
              <Button
                type="button"
                variant={targetStatus === 'CANCELLED' ? 'danger' : 'primary'}
                size="sm"
                isLoading={isStatusUpdating}
                onClick={handleConfirmStatusChange}
              >
                Confirmer
              </Button>
            </div>
          }
        >
          {targetStatus === 'CANCELLED' ? (
            <div>
              <label
                htmlFor="event-cancel-reason"
                className="block text-xs font-medium text-[var(--foreground)] mb-1.5"
              >
                Motif de l’annulation (notifié aux inscrits)
              </label>
              <textarea
                id="event-cancel-reason"
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex : Report pour raisons organisationnelles…"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Confirmez-vous le changement de statut de l’événement « {statusModalEvent?.titleFr} » ?
            </p>
          )}
        </Modal>

        {/* Modale Confirmation Suppression / Archivage */}
        <ConfirmModal
          isOpen={deleteModalEvent !== null}
          onClose={() => setDeleteModalEvent(null)}
          onConfirm={handleConfirmDelete}
          title="Supprimer ou archiver cet événement ?"
          description={
            deleteModalEvent
              ? `Si des participants sont déjà inscrits à « ${deleteModalEvent.titleFr} », il sera archivé pour préserver l’historique et les récompenses. S’il est en brouillon sans inscription, il sera supprimé définitivement.`
              : ''
          }
          confirmText="Confirmer"
          variant="danger"
          isLoading={isDeleting}
        />
      </div>
    </AdminShell>
  );
}

export default function EventsAdminPage() {
  return (
    <Suspense
      fallback={
        <AdminShell>
          <div className="flex items-center justify-center min-h-[300px]">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--accent)]" />
          </div>
        </AdminShell>
      }
    >
      <EventsAdminPageContent />
    </Suspense>
  );
}
