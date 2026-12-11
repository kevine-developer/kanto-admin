'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Modal, Pagination } from '@/components/ui';
import { useToast } from '@/lib/hooks/useToast';
import {
  partnersAdminService,
  MarketingRequestItem,
  MarketingRequestStatus,
} from '@/services/partners.service';
import {
  Megaphone,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  Calendar,
  MessageSquare,
  Send,
  RefreshCw,
  Eye,
  AlertTriangle,
  RotateCcw,
  ArrowLeft,
} from 'lucide-react';

const PAGE_LIMIT = 15;

const STATUS_META: Record<
  MarketingRequestStatus,
  { label: string; className: string }
> = {
  DRAFT: {
    label: 'Brouillon',
    className:
      'bg-[var(--input-bg)] text-[var(--text-subtle)] border-[var(--card-border)]',
  },
  SUBMITTED: {
    label: 'Soumise',
    className:
      'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  UNDER_REVIEW: {
    label: 'En cours d’étude',
    className:
      'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  INFO_REQUESTED: {
    label: 'Infos demandées',
    className:
      'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  ACCEPTED: {
    label: 'Acceptée',
    className:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  PENDING_PAYMENT: {
    label: 'Paiement en attente',
    className: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
  SCHEDULED: {
    label: 'Programmée',
    className: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
  RUNNING: {
    label: 'En diffusion',
    className:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  COMPLETED: {
    label: 'Terminée',
    className:
      'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent)]/25',
  },
  REJECTED: {
    label: 'Refusée',
    className: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  CANCELLED: {
    label: 'Annulée',
    className: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
  },
};

function getStatusBadge(status: MarketingRequestStatus) {
  const meta = STATUS_META[status] || {
    label: status,
    className:
      'bg-[var(--input-bg)] text-[var(--text-muted)] border-[var(--card-border)]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${meta.className}`}
    >
      {(status === 'ACCEPTED' || status === 'RUNNING' || status === 'COMPLETED') && (
        <CheckCircle2 size={11} />
      )}
      {(status === 'SUBMITTED' ||
        status === 'UNDER_REVIEW' ||
        status === 'INFO_REQUESTED') && <Clock size={11} />}
      {(status === 'REJECTED' || status === 'CANCELLED') && <XCircle size={11} />}
      {meta.label}
    </span>
  );
}

function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

export default function MarketingRequestsAdminPage() {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [requests, setRequests] = useState<MarketingRequestItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [selectedRequest, setSelectedRequest] = useState<MarketingRequestItem | null>(
    null,
  );
  const [newMessage, setNewMessage] = useState('');
  const [isSendingMessage, setIsSendingMessage] = useState(false);

  // Modale de révision de statut (dates effectives + note admin)
  const [reviewTargetStatus, setReviewTargetStatus] =
    useState<MarketingRequestStatus | null>(null);
  const [actualStartDate, setActualStartDate] = useState('');
  const [actualEndDate, setActualEndDate] = useState('');
  const [adminFeedback, setAdminFeedback] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const fetchRequests = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await partnersAdminService.getMarketingRequests({
        status:
          statusFilter !== 'ALL'
            ? (statusFilter as MarketingRequestStatus)
            : undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setRequests(res.items || []);
      setTotal(res.pagination?.total || 0);
      setTotalPages(res.pagination?.totalPages || 1);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de récupérer les demandes marketing.';
      setErrorMessage(msg);
      toastRef.current.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    void fetchRequests();
  }, [fetchRequests]);

  const handleSelectRequest = async (req: MarketingRequestItem) => {
    setSelectedRequest(req);
    try {
      const details = await partnersAdminService.getMarketingRequestDetails(req.id);
      setSelectedRequest(details);
    } catch {
      // Conserve l'aperçu initial déjà présent
    }
  };

  const handleSendMessage = async () => {
    if (!selectedRequest || !newMessage.trim()) return;

    setIsSendingMessage(true);
    try {
      await partnersAdminService.sendMarketingMessage(
        selectedRequest.id,
        newMessage.trim(),
      );
      toastRef.current.success('Message transmis à l’organisateur.');

      const updated = await partnersAdminService.getMarketingRequestDetails(
        selectedRequest.id,
      );
      setSelectedRequest(updated);
      setNewMessage('');
      await fetchRequests();
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Erreur lors de l’envoi.',
      );
    } finally {
      setIsSendingMessage(false);
    }
  };

  const openStatusModal = (nextStatus: MarketingRequestStatus) => {
    if (!selectedRequest) return;
    setReviewTargetStatus(nextStatus);
    setActualStartDate(
      toDateInputValue(selectedRequest.actualStartDate || selectedRequest.requestedStartDate),
    );
    setActualEndDate(
      toDateInputValue(selectedRequest.actualEndDate || selectedRequest.requestedEndDate),
    );
    setAdminFeedback('');
  };

  const handleConfirmStatusChange = async () => {
    if (!selectedRequest || !reviewTargetStatus) return;

    if (reviewTargetStatus === 'REJECTED' && !adminFeedback.trim()) {
      toastRef.current.warning(
        'Veuillez indiquer un motif pour le refus de la demande.',
      );
      return;
    }

    setIsUpdatingStatus(true);
    try {
      await partnersAdminService.reviewMarketingRequest(selectedRequest.id, {
        status: reviewTargetStatus,
        actualStartDate:
          reviewTargetStatus === 'SCHEDULED' || reviewTargetStatus === 'RUNNING'
            ? actualStartDate || undefined
            : undefined,
        actualEndDate:
          reviewTargetStatus === 'SCHEDULED' || reviewTargetStatus === 'RUNNING'
            ? actualEndDate || undefined
            : undefined,
        adminFeedback: adminFeedback.trim() || undefined,
      });

      toastRef.current.success(
        `Statut mis à jour : ${STATUS_META[reviewTargetStatus]?.label || reviewTargetStatus}.`,
      );

      const updated = await partnersAdminService.getMarketingRequestDetails(
        selectedRequest.id,
      );
      setSelectedRequest(updated);
      setReviewTargetStatus(null);
      setAdminFeedback('');
      await fetchRequests();
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Impossible de modifier le statut.',
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const ctrPercent =
    selectedRequest && selectedRequest.impressionsCount > 0
      ? (
          (selectedRequest.clicksCount / selectedRequest.impressionsCount) *
          100
        ).toFixed(1)
      : '0.0';

  return (
    <AdminShell>
      <div className="space-y-5 pb-8">
        <PageHeader
          title="Campagnes & Sponsoring Partenaires"
          description="Instruction des demandes de visibilité, négociation commerciale et suivi de diffusion."
          badge={
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] tabular-nums">
              {total} {total > 1 ? 'demandes' : 'demande'}
            </span>
          }
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void fetchRequests()}
              disabled={isLoading}
              leftIcon={<RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />}
            >
              Actualiser
            </Button>
          }
        />

        {/* Barre de filtres */}
        <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filtrer les demandes marketing par statut"
              className="px-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)] cursor-pointer"
            >
              <option value="ALL">Tous les statuts</option>
              <option value="SUBMITTED">Soumises (Nouvelles)</option>
              <option value="UNDER_REVIEW">En cours d’étude</option>
              <option value="INFO_REQUESTED">Infos demandées</option>
              <option value="ACCEPTED">Acceptées / Devis validé</option>
              <option value="SCHEDULED">Programmées</option>
              <option value="RUNNING">En cours de diffusion</option>
              <option value="COMPLETED">Terminées</option>
              <option value="REJECTED">Refusées</option>
            </select>

            {statusFilter !== 'ALL' && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStatusFilter('ALL');
                  setPage(1);
                }}
                leftIcon={<RotateCcw size={13} />}
              >
                Réinitialiser
              </Button>
            )}
          </div>

          <span className="text-xs text-[var(--text-muted)]">
            Sélectionnez une demande pour négocier ou planifier sa diffusion.
          </span>
        </div>

        {/* Contenu principal : liste + détail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Liste des campagnes */}
          <div
            className={`lg:col-span-7 space-y-4 ${
              selectedRequest ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
              {isLoading ? (
                <div className="p-12 text-center space-y-2">
                  <RefreshCw
                    size={22}
                    className="mx-auto animate-spin text-[var(--accent)]"
                  />
                  <p className="text-xs text-[var(--text-muted)]">
                    Chargement des demandes de sponsoring...
                  </p>
                </div>
              ) : errorMessage ? (
                <div className="p-8 text-center space-y-3">
                  <AlertTriangle size={28} className="mx-auto text-red-500" />
                  <div>
                    <p className="text-sm font-semibold text-[var(--foreground)]">
                      Impossible de charger les demandes
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      {errorMessage}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => void fetchRequests()}>
                    Réessayer
                  </Button>
                </div>
              ) : requests.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <Megaphone size={28} className="mx-auto text-[var(--text-subtle)]" />
                  <p className="text-sm font-semibold text-[var(--foreground)]">
                    Aucune demande marketing
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Aucun partenaire n’a soumis de campagne correspondant à ce filtre.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--card-border)]">
                  {requests.map((req) => {
                    const isSelected = selectedRequest?.id === req.id;
                    return (
                      <button
                        key={req.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => void handleSelectRequest(req)}
                        className={`w-full text-left p-4 sm:p-5 transition-colors flex flex-col gap-2.5 cursor-pointer border-l-4 ${
                          isSelected
                            ? 'bg-[var(--accent-light)] border-l-[var(--accent)]'
                            : 'hover:bg-[var(--card-hover)] border-l-transparent'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 w-full">
                          <div className="flex items-center gap-2 font-semibold text-sm text-[var(--foreground)] min-w-0">
                            <Building2
                              size={15}
                              className="text-[var(--accent)] shrink-0"
                            />
                            <span className="truncate">{req.partner.name}</span>
                          </div>
                          {getStatusBadge(req.status)}
                        </div>

                        <div className="text-xs text-[var(--text-muted)]">
                          Événement :{' '}
                          <strong className="text-[var(--foreground)]">
                            {req.event.titleFr}
                          </strong>
                        </div>

                        <div className="flex items-center gap-4 text-xs text-[var(--text-muted)] flex-wrap tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={12} className="text-[var(--text-subtle)]" />
                            Du{' '}
                            {new Date(req.requestedStartDate).toLocaleDateString('fr-FR')}{' '}
                            au {new Date(req.requestedEndDate).toLocaleDateString('fr-FR')}
                          </span>
                          {req.proposedBudget != null && (
                            <span className="font-semibold text-[var(--accent-text)]">
                              Budget : {req.proposedBudget.toLocaleString('fr-FR')}{' '}
                              {req.currency || 'MGA'}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Eye size={12} className="text-[var(--text-subtle)]" />
                            {req.impressionsCount} vues
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalCount={total}
              pageSize={PAGE_LIMIT}
              onPageChange={setPage}
              isLoading={isLoading}
              itemLabel="demandes"
            />
          </div>

          {/* Panneau détails & négociation */}
          <div
            className={`lg:col-span-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5 space-y-4 ${
              selectedRequest ? 'block' : 'hidden lg:block'
            }`}
          >
            {selectedRequest ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--card-border)]">
                  <div>
                    <button
                      type="button"
                      onClick={() => setSelectedRequest(null)}
                      className="lg:hidden inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] mb-2"
                    >
                      <ArrowLeft size={13} />
                      Retour aux demandes
                    </button>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                      Détail de la campagne
                    </div>
                    <h3 className="text-base font-semibold text-[var(--foreground)] mt-0.5">
                      {selectedRequest.partner.name}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Événement : {selectedRequest.event.titleFr}
                    </p>
                  </div>
                  {getStatusBadge(selectedRequest.status)}
                </div>

                {(selectedRequest.campaignGoals || selectedRequest.targetAudience) && (
                  <div className="p-3 rounded-xl border border-[var(--card-border)] bg-[var(--input-bg)] space-y-1.5 text-xs">
                    {selectedRequest.campaignGoals && (
                      <p>
                        <strong className="text-[var(--foreground)]">Objectif :</strong>{' '}
                        <span className="text-[var(--text-muted)]">
                          {selectedRequest.campaignGoals}
                        </span>
                      </p>
                    )}
                    {selectedRequest.targetAudience && (
                      <p>
                        <strong className="text-[var(--foreground)]">Audience :</strong>{' '}
                        <span className="text-[var(--text-muted)]">
                          {selectedRequest.targetAudience}
                        </span>
                      </p>
                    )}
                  </div>
                )}

                {selectedRequest.placements?.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-[var(--text-muted)]">
                      Emplacements sollicités
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedRequest.placements.map((p) => (
                        <span
                          key={p.placement.id}
                          className="px-2.5 py-1 rounded-md border border-[var(--card-border)] bg-[var(--input-bg)] text-xs font-medium text-[var(--foreground)]"
                        >
                          {p.placement.nameFr}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-2 p-3 rounded-xl border border-[var(--card-border)] bg-[var(--input-bg)] text-center tabular-nums">
                  <div>
                    <div className="text-[11px] text-[var(--text-subtle)]">Vues</div>
                    <div className="text-sm font-bold text-[var(--foreground)]">
                      {selectedRequest.impressionsCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-subtle)]">Clics</div>
                    <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      {selectedRequest.clicksCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-subtle)]">CTR</div>
                    <div className="text-sm font-bold text-[var(--foreground)]">
                      {ctrPercent}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-subtle)]">Inscrits</div>
                    <div className="text-sm font-bold text-[var(--accent-text)]">
                      {selectedRequest.conversionsCount}
                    </div>
                  </div>
                </div>

                {/* Décisions de statut */}
                <div className="space-y-2 pt-2 border-t border-[var(--card-border)]">
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    Décision / Cycle de diffusion
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isUpdatingStatus}
                      onClick={() => openStatusModal('ACCEPTED')}
                    >
                      Accepter / Devis
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isUpdatingStatus}
                      onClick={() => openStatusModal('SCHEDULED')}
                    >
                      Programmer
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isUpdatingStatus}
                      onClick={() => openStatusModal('RUNNING')}
                    >
                      Lancer diffusion
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isUpdatingStatus}
                      onClick={() => openStatusModal('COMPLETED')}
                    >
                      Clôturer
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isUpdatingStatus}
                      onClick={() => openStatusModal('INFO_REQUESTED')}
                    >
                      Demander infos
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={isUpdatingStatus}
                      onClick={() => openStatusModal('REJECTED')}
                    >
                      Refuser
                    </Button>
                  </div>
                </div>

                {/* Fil de discussion */}
                <div className="space-y-3 pt-2 border-t border-[var(--card-border)]">
                  <div className="text-xs font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                    <MessageSquare size={13} />
                    <span>Fil de négociation avec l’organisateur</span>
                  </div>

                  <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                    {Array.isArray(selectedRequest.messages) &&
                    selectedRequest.messages.length > 0 ? (
                      selectedRequest.messages.map((m, idx) => (
                        <div
                          key={idx}
                          className={`p-2.5 rounded-lg text-xs border ${
                            m.senderRole === 'ADMIN'
                              ? 'bg-[var(--accent-light)] border-[var(--accent)]/30 text-[var(--foreground)] ml-4'
                              : 'bg-[var(--input-bg)] border-[var(--card-border)] text-[var(--foreground)] mr-4'
                          }`}
                        >
                          <div className="font-semibold text-[10px] text-[var(--text-subtle)] mb-0.5">
                            {m.senderName} ({m.senderRole})
                          </div>
                          <p className="leading-relaxed">{m.text}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-[var(--text-subtle)] italic">
                        Aucun échange pour l’instant.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      placeholder="Votre réponse à l’organisateur..."
                      aria-label="Message à l’organisateur"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleSendMessage();
                      }}
                      className="flex-1 px-3 py-2 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder-[var(--text-subtle)] outline-none focus:border-[var(--accent)]"
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      isLoading={isSendingMessage}
                      disabled={isSendingMessage || !newMessage.trim()}
                      onClick={() => void handleSendMessage()}
                      aria-label="Envoyer le message"
                      leftIcon={<Send size={13} />}
                    >
                      Envoyer
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-16 text-center space-y-2">
                <Megaphone size={28} className="mx-auto text-[var(--text-subtle)]" />
                <p className="text-sm font-medium text-[var(--foreground)]">
                  Sélectionnez une demande
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Cliquez sur une campagne à gauche pour consulter son dossier et
                  échanger avec le partenaire.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modale de changement de statut / planification */}
      <Modal
        isOpen={Boolean(selectedRequest && reviewTargetStatus)}
        onClose={() => {
          if (!isUpdatingStatus) {
            setReviewTargetStatus(null);
            setAdminFeedback('');
          }
        }}
        title={
          reviewTargetStatus
            ? `Passer la campagne à : ${STATUS_META[reviewTargetStatus]?.label || reviewTargetStatus}`
            : 'Mettre à jour la campagne'
        }
        subtitle={
          selectedRequest
            ? `${selectedRequest.partner.name} — ${selectedRequest.event.titleFr}`
            : undefined
        }
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button
              variant="outline"
              size="sm"
              disabled={isUpdatingStatus}
              onClick={() => {
                setReviewTargetStatus(null);
                setAdminFeedback('');
              }}
            >
              Annuler
            </Button>
            <Button
              variant={reviewTargetStatus === 'REJECTED' ? 'danger' : 'primary'}
              size="sm"
              isLoading={isUpdatingStatus}
              onClick={() => void handleConfirmStatusChange()}
            >
              Confirmer la décision
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {(reviewTargetStatus === 'SCHEDULED' || reviewTargetStatus === 'RUNNING') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="campaign-actual-start"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1"
                >
                  Début effectif
                </label>
                <input
                  id="campaign-actual-start"
                  type="date"
                  value={actualStartDate}
                  onChange={(e) => setActualStartDate(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label
                  htmlFor="campaign-actual-end"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1"
                >
                  Fin effective
                </label>
                <input
                  id="campaign-actual-end"
                  type="date"
                  value={actualEndDate}
                  onChange={(e) => setActualEndDate(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="campaign-admin-feedback"
              className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
            >
              {reviewTargetStatus === 'REJECTED'
                ? 'Motif du refus (obligatoire) *'
                : 'Note / retour à l’organisateur (facultatif)'}
            </label>
            <textarea
              id="campaign-admin-feedback"
              rows={3}
              value={adminFeedback}
              onChange={(e) => setAdminFeedback(e.target.value)}
              placeholder="Ex. Créneau confirmé, devis validé ou éléments complémentaires attendus..."
              className="w-full p-2.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder-[var(--text-subtle)] outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>
      </Modal>
    </AdminShell>
  );
}
