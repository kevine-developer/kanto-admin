'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Modal, Pagination } from '@/components/ui';
import { useToast } from '@/lib/hooks/useToast';
import {
  partnersAdminService,
  PartnerEventItem,
  EventModerationStatus,
} from '@/services/partners.service';
import {
  Calendar,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  Users,
  RefreshCw,
  AlertTriangle,
  Ban,
  RotateCcw,
} from 'lucide-react';

const PAGE_LIMIT = 15;

function getModerationBadge(status: EventModerationStatus) {
  switch (status) {
    case 'APPROVED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 size={12} />
          Approuvé & Publié
        </span>
      );
    case 'PENDING_REVIEW':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
          <Clock size={12} />
          À examiner
        </span>
      );
    case 'REJECTED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20">
          <XCircle size={12} />
          Rejeté
        </span>
      );
    case 'SUSPENDED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
          <AlertTriangle size={12} />
          Suspendu
        </span>
      );
    case 'DRAFT':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--input-bg)] text-[var(--text-muted)] border border-[var(--card-border)]">
          Brouillon
        </span>
      );
  }
}

export default function PartnerEventsAdminPage() {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [events, setEvents] = useState<PartnerEventItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [moderationFilter, setModerationFilter] = useState<string>('PENDING_REVIEW');

  const [selectedEvent, setSelectedEvent] = useState<PartnerEventItem | null>(null);
  const [decision, setDecision] = useState<EventModerationStatus | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (search === debouncedSearch) return;
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  const fetchEvents = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await partnersAdminService.getPartnerEvents({
        search: debouncedSearch.trim() || undefined,
        moderationStatus:
          moderationFilter !== 'ALL'
            ? (moderationFilter as EventModerationStatus)
            : undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setEvents(res.items || []);
      setTotal(res.pagination?.total || 0);
      setTotalPages(res.pagination?.totalPages || 1);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de récupérer les événements partenaires.';
      setErrorMessage(msg);
      toastRef.current.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, moderationFilter, page]);

  useEffect(() => {
    void fetchEvents();
  }, [fetchEvents]);

  const hasActiveFilters = Boolean(
    search.trim() || moderationFilter !== 'PENDING_REVIEW',
  );

  const handleResetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setModerationFilter('ALL');
    setPage(1);
  };

  const openDecisionModal = (
    event: PartnerEventItem,
    nextDecision: EventModerationStatus,
  ) => {
    setSelectedEvent(event);
    setDecision(nextDecision);
    setRejectionReason(event.moderationRejectionReason || '');
  };

  const handleReview = async () => {
    if (!selectedEvent || !decision) return;

    if (
      (decision === 'REJECTED' || decision === 'SUSPENDED') &&
      !rejectionReason.trim()
    ) {
      toastRef.current.warning(
        'Veuillez saisir un motif explicatif pour informer l’organisateur.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await partnersAdminService.reviewPartnerEvent(selectedEvent.id, {
        decision,
        rejectionReason: rejectionReason.trim() || undefined,
      });

      toastRef.current.success(
        `L’événement « ${selectedEvent.titleFr} » est maintenant : ${
          decision === 'APPROVED'
            ? 'Approuvé'
            : decision === 'SUSPENDED'
            ? 'Suspendu'
            : 'Refusé'
        }.`,
      );

      setSelectedEvent(null);
      setDecision(null);
      setRejectionReason('');
      await fetchEvents();
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Une erreur est survenue.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminShell>
      <div className="space-y-5 pb-8">
        <PageHeader
          title="Modération des Événements Partenaires"
          description="Examinez et validez les événements culturels soumis par les tiers avant leur parution dans l’application."
          badge={
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] tabular-nums">
              {total} {total > 1 ? 'événements' : 'événement'}
            </span>
          }
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void fetchEvents()}
              disabled={isLoading}
              leftIcon={<RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />}
            >
              Actualiser
            </Button>
          }
        />

        {/* Barre de filtres */}
        <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-md">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] pointer-events-none"
            />
            <input
              type="text"
              placeholder="Rechercher par titre, organisateur ou slug..."
              aria-label="Rechercher un événement partenaire"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder-[var(--text-subtle)] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={moderationFilter}
              onChange={(e) => {
                setModerationFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filtrer par statut de modération"
              className="px-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)] cursor-pointer"
            >
              <option value="ALL">Tous les statuts</option>
              <option value="PENDING_REVIEW">En attente de revue (Prioritaire)</option>
              <option value="APPROVED">Approuvés (En ligne)</option>
              <option value="REJECTED">Rejetés</option>
              <option value="SUSPENDED">Suspendus</option>
            </select>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                leftIcon={<RotateCcw size={13} />}
              >
                Tout voir
              </Button>
            )}
          </div>
        </div>

        {/* Liste */}
        {isLoading ? (
          <div className="p-12 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-2">
            <RefreshCw size={22} className="mx-auto animate-spin text-[var(--accent)]" />
            <p className="text-xs text-[var(--text-muted)]">
              Chargement des événements partenaires...
            </p>
          </div>
        ) : errorMessage ? (
          <div className="p-8 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-3">
            <AlertTriangle size={28} className="mx-auto text-red-500" />
            <div>
              <p className="text-sm font-semibold text-[var(--foreground)]">
                Impossible de charger les événements partenaires
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">{errorMessage}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void fetchEvents()}>
              Réessayer
            </Button>
          </div>
        ) : events.length === 0 ? (
          <div className="p-12 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-3">
            <Calendar size={28} className="mx-auto text-[var(--text-subtle)]" />
            <div>
              <p className="text-sm font-semibold text-[var(--foreground)]">
                Aucun événement à modérer
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Aucun événement ne correspond aux critères actuels.
              </p>
            </div>
            {moderationFilter !== 'ALL' && (
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                Afficher tous les statuts
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] divide-y divide-[var(--card-border)]">
              {events.map((event) => (
                <div
                  key={event.id}
                  className="p-4 sm:p-5 hover:bg-[var(--card-hover)] transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl border border-[var(--card-border)] bg-[var(--input-bg)] overflow-hidden shrink-0 flex items-center justify-center text-[var(--text-subtle)]">
                      {event.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={event.imageUrl}
                          alt={event.titleFr}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Calendar size={20} />
                      )}
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="font-semibold text-[var(--foreground)] text-sm sm:text-base">
                          {event.titleFr}
                        </h3>
                        {getModerationBadge(event.moderationStatus)}
                      </div>

                      {event.titleMg && (
                        <div className="flex items-center gap-1.5 text-xs text-[var(--accent-text)] font-medium">
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-mono border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-subtle)]">
                            MG
                          </span>
                          <span>{event.titleMg}</span>
                        </div>
                      )}

                      {event.descriptionFr && (
                        <p className="text-xs text-[var(--text-muted)] line-clamp-2 max-w-2xl">
                          {event.descriptionFr}
                        </p>
                      )}

                      {event.moderationRejectionReason && (
                        <p className="text-xs text-rose-600 dark:text-rose-400">
                          Motif précédent : {event.moderationRejectionReason}
                        </p>
                      )}

                      <div className="flex items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)] pt-0.5 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <Building2 size={13} className="text-[var(--text-subtle)]" />
                          <strong className="text-[var(--foreground)]">
                            {event.partner?.name || 'Partenaire inconnu'}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock size={13} className="text-[var(--text-subtle)]" />
                          Du {new Date(event.startDate).toLocaleDateString('fr-FR')} au{' '}
                          {new Date(event.endDate).toLocaleDateString('fr-FR')}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Users size={13} className="text-[var(--text-subtle)]" />
                          {event.currentParticipantsCount} /{' '}
                          {event.maxParticipants
                            ? `${event.maxParticipants} max`
                            : 'Illimité'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-end lg:self-center shrink-0">
                    {event.moderationStatus !== 'APPROVED' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => openDecisionModal(event, 'APPROVED')}
                        leftIcon={<CheckCircle2 size={13} />}
                      >
                        Approuver
                      </Button>
                    )}

                    {event.moderationStatus === 'APPROVED' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openDecisionModal(event, 'SUSPENDED')}
                        leftIcon={<Ban size={13} />}
                      >
                        Suspendre
                      </Button>
                    )}

                    {event.moderationStatus !== 'REJECTED' && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => openDecisionModal(event, 'REJECTED')}
                        leftIcon={<XCircle size={13} />}
                      >
                        Refuser
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalCount={total}
              pageSize={PAGE_LIMIT}
              onPageChange={setPage}
              isLoading={isLoading}
              itemLabel="événements"
            />
          </>
        )}
      </div>

      {/* Modale de décision */}
      <Modal
        isOpen={Boolean(selectedEvent && decision)}
        onClose={() => {
          if (!isSubmitting) {
            setSelectedEvent(null);
            setDecision(null);
            setRejectionReason('');
          }
        }}
        title={
          decision === 'APPROVED'
            ? 'Approuver la parution de l’événement'
            : decision === 'SUSPENDED'
            ? 'Suspendre l’événement'
            : 'Refuser l’événement'
        }
        subtitle={
          selectedEvent
            ? `${selectedEvent.titleFr} — ${selectedEvent.partner?.name || 'Partenaire'}`
            : undefined
        }
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={() => {
                setSelectedEvent(null);
                setDecision(null);
                setRejectionReason('');
              }}
            >
              Annuler
            </Button>
            <Button
              variant={decision === 'APPROVED' ? 'primary' : 'danger'}
              size="sm"
              isLoading={isSubmitting}
              onClick={() => void handleReview()}
            >
              {decision === 'APPROVED'
                ? 'Confirmer la publication'
                : decision === 'SUSPENDED'
                ? 'Confirmer la suspension'
                : 'Confirmer le refus'}
            </Button>
          </div>
        }
      >
        {decision === 'APPROVED' ? (
          <p className="text-xs leading-relaxed p-3.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300">
            En approuvant cet événement, il deviendra visible dans l’application Kanto MG
            (Catalogue officiel et suggestions culturelles) et les membres pourront s’y
            inscrire.
          </p>
        ) : (
          <div className="space-y-2">
            <label
              htmlFor="event-moderation-reason"
              className="block text-xs font-medium text-[var(--text-muted)]"
            >
              {decision === 'SUSPENDED'
                ? 'Motif de la suspension (obligatoire) *'
                : 'Motif du refus (obligatoire) *'}
            </label>
            <textarea
              id="event-moderation-reason"
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Ex. Titre, date ou contenu non conforme à la charte culturelle Kanto MG..."
              className="w-full p-2.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder-[var(--text-subtle)] outline-none focus:border-[var(--accent)]"
            />
          </div>
        )}
      </Modal>
    </AdminShell>
  );
}
