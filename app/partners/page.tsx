'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Modal, Pagination } from '@/components/ui';
import { useToast } from '@/lib/hooks/useToast';
import {
  partnersAdminService,
  PartnerItem,
  PartnerStatus,
  PartnerType,
} from '@/services/partners.service';
import {
  Building2,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  ExternalLink,
  KeyRound,
  Calendar,
  RefreshCw,
  ShieldCheck,
  Ban,
  Eye,
  RotateCcw,
} from 'lucide-react';

const PAGE_LIMIT = 15;

const PARTNER_TYPE_LABELS: Record<PartnerType, string> = {
  ASSOCIATION: 'Association',
  COMPANY: 'Entreprise',
  INSTITUTION: 'Institution',
  INDEPENDENT_ORGANIZER: 'Organisateur indépendant',
  DEVELOPER: 'Développeur',
  OTHER: 'Autre',
};

function getPartnerStatusBadge(status: PartnerStatus) {
  switch (status) {
    case 'VERIFIED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 size={12} />
          Vérifié
        </span>
      );
    case 'PENDING_VERIFICATION':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
          <Clock size={12} />
          En attente
        </span>
      );
    case 'SUSPENDED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
          <Ban size={12} />
          Suspendu
        </span>
      );
    case 'REJECTED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20">
          <XCircle size={12} />
          Refusé
        </span>
      );
  }
}

export default function PartnersAdminPage() {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [partners, setPartners] = useState<PartnerItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [detailPartner, setDetailPartner] = useState<PartnerItem | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [selectedPartner, setSelectedPartner] = useState<PartnerItem | null>(null);
  const [modalAction, setModalAction] = useState<'VERIFY' | 'REJECT' | 'SUSPEND' | null>(
    null,
  );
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

  const fetchPartners = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await partnersAdminService.getPartners({
        search: debouncedSearch.trim() || undefined,
        status: statusFilter !== 'ALL' ? (statusFilter as PartnerStatus) : undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setPartners(res.items || []);
      setTotal(res.pagination?.total || 0);
      setTotalPages(res.pagination?.totalPages || 1);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de récupérer les organisations partenaires.';
      setErrorMessage(msg);
      toastRef.current.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, statusFilter, page]);

  useEffect(() => {
    void fetchPartners();
  }, [fetchPartners]);

  const hasActiveFilters = Boolean(search.trim() || statusFilter !== 'ALL');

  const handleResetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setPage(1);
  };

  const handleOpenDetails = async (partner: PartnerItem) => {
    setDetailPartner(partner);
    setIsLoadingDetail(true);
    try {
      const fresh = await partnersAdminService.getPartnerDetails(partner.id);
      setDetailPartner(fresh);
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les détails complets.',
      );
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleAction = async () => {
    if (!selectedPartner || !modalAction) return;

    let targetStatus: PartnerStatus;
    if (modalAction === 'VERIFY') targetStatus = 'VERIFIED';
    else if (modalAction === 'REJECT') targetStatus = 'REJECTED';
    else targetStatus = 'SUSPENDED';

    if (modalAction === 'REJECT' && !rejectionReason.trim()) {
      toastRef.current.warning(
        'Veuillez préciser la raison du rejet pour informer l’organisation.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await partnersAdminService.verifyPartner(selectedPartner.id, {
        status: targetStatus,
        rejectionReason: rejectionReason.trim() || undefined,
      });

      toastRef.current.success(
        `Statut de « ${selectedPartner.name} » mis à jour : ${
          targetStatus === 'VERIFIED'
            ? 'Vérifié'
            : targetStatus === 'SUSPENDED'
            ? 'Suspendu'
            : 'Refusé'
        }.`,
      );

      setSelectedPartner(null);
      setModalAction(null);
      setRejectionReason('');
      await fetchPartners();
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error
          ? err.message
          : 'Une erreur est survenue lors de la mise à jour.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const openActionModal = (
    partner: PartnerItem,
    action: 'VERIFY' | 'REJECT' | 'SUSPEND',
  ) => {
    setSelectedPartner(partner);
    setModalAction(action);
    setRejectionReason(partner.rejectionReason || '');
  };

  return (
    <AdminShell>
      <div className="space-y-5 pb-8">
        <PageHeader
          title="Organisations Partenaires & API"
          description="Validation des associations, institutions et éditeurs tiers autorisés à publier via le portail ou l’API Partenaires."
          badge={
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] tabular-nums">
              {total} {total > 1 ? 'organisations' : 'organisation'}
            </span>
          }
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void fetchPartners()}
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
              placeholder="Rechercher par nom, e-mail ou identifiant..."
              aria-label="Rechercher une organisation"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder-[var(--text-subtle)] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filtrer par statut d'organisation"
              className="px-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-[var(--accent)] cursor-pointer"
            >
              <option value="ALL">Tous les statuts</option>
              <option value="PENDING_VERIFICATION">En attente de validation</option>
              <option value="VERIFIED">Vérifiés (Actifs)</option>
              <option value="SUSPENDED">Suspendus</option>
              <option value="REJECTED">Refusés</option>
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

        {/* Corps principal */}
        {isLoading ? (
          <div className="p-12 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-2">
            <RefreshCw size={22} className="mx-auto animate-spin text-[var(--accent)]" />
            <p className="text-xs text-[var(--text-muted)]">
              Chargement des organisations partenaires...
            </p>
          </div>
        ) : errorMessage ? (
          <div className="p-8 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-3">
            <AlertTriangle size={28} className="mx-auto text-red-500" />
            <div>
              <p className="text-sm font-semibold text-[var(--foreground)]">
                Impossible de charger les partenaires
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">{errorMessage}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void fetchPartners()}>
              Réessayer
            </Button>
          </div>
        ) : partners.length === 0 ? (
          <div className="p-12 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-3">
            <Building2 size={28} className="mx-auto text-[var(--text-subtle)]" />
            <div>
              <p className="text-sm font-semibold text-[var(--foreground)]">
                Aucune organisation trouvée
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {hasActiveFilters
                  ? 'Aucun partenaire ne correspond aux critères sélectionnés.'
                  : 'Aucune organisation inscrite pour le moment.'}
              </p>
            </div>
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
              {partners.map((partner) => (
                <div
                  key={partner.id}
                  className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[var(--foreground)] truncate">
                          {partner.name}
                        </span>
                        {partner.websiteUrl && (
                          <a
                            href={partner.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Site web de ${partner.name}`}
                            className="text-[var(--text-muted)] hover:text-[var(--accent)]"
                          >
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                        {partner.email}
                      </p>
                    </div>
                    {getPartnerStatusBadge(partner.status)}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                    <span className="px-2 py-0.5 rounded bg-[var(--input-bg)] border border-[var(--card-border)] text-[11px]">
                      {PARTNER_TYPE_LABELS[partner.type] || partner.type}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar size={12} /> {partner._count?.events ?? 0} évts
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <KeyRound size={12} /> {partner._count?.apiKeys ?? 0} clés API
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--card-border)] flex flex-wrap items-center justify-end gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleOpenDetails(partner)}
                      leftIcon={<Eye size={13} />}
                    >
                      Détails
                    </Button>
                    {partner.status !== 'VERIFIED' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => openActionModal(partner, 'VERIFY')}
                        leftIcon={<ShieldCheck size={13} />}
                      >
                        Valider
                      </Button>
                    )}
                    {partner.status !== 'SUSPENDED' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openActionModal(partner, 'SUSPEND')}
                        leftIcon={<Ban size={13} />}
                      >
                        Suspendre
                      </Button>
                    )}
                    {partner.status !== 'REJECTED' && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => openActionModal(partner, 'REJECT')}
                        leftIcon={<XCircle size={13} />}
                      >
                        Rejeter
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Tableau tablette & bureau (md+) */}
            <div className="hidden md:block rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--card-border)] bg-[var(--input-bg)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                      <th className="py-3 px-4">Organisation</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4 hidden lg:table-cell">Contact</th>
                      <th className="py-3 px-4">Statut</th>
                      <th className="py-3 px-4 text-center">Événements</th>
                      <th className="py-3 px-4 text-center">Clés API</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--card-border)]">
                    {partners.map((partner) => (
                      <tr
                        key={partner.id}
                        className="hover:bg-[var(--card-hover)] transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg border border-[var(--card-border)] bg-[var(--accent-light)] text-[var(--accent-text)] flex items-center justify-center font-semibold text-xs shrink-0 overflow-hidden">
                              {partner.logoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={partner.logoUrl}
                                  alt={partner.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                partner.name.slice(0, 2).toUpperCase()
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-[var(--foreground)] flex items-center gap-1.5">
                                <span className="truncate max-w-[190px]">{partner.name}</span>
                                {partner.websiteUrl && (
                                  <a
                                    href={partner.websiteUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Site web de ${partner.name}`}
                                    className="text-[var(--text-subtle)] hover:text-[var(--accent)]"
                                  >
                                    <ExternalLink size={12} />
                                  </a>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-[var(--text-subtle)]">
                                /partners/{partner.slug}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap text-[var(--text-muted)]">
                          {PARTNER_TYPE_LABELS[partner.type] || partner.type}
                        </td>

                        <td className="py-3 px-4 hidden lg:table-cell">
                          <div className="text-[var(--foreground)]">{partner.email}</div>
                          {partner.phone && (
                            <div className="text-[11px] text-[var(--text-muted)]">
                              {partner.phone}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          {getPartnerStatusBadge(partner.status)}
                        </td>

                        <td className="py-3 px-4 text-center whitespace-nowrap tabular-nums">
                          <span className="inline-flex items-center gap-1 text-[var(--foreground)] font-medium">
                            <Calendar size={12} className="text-[var(--text-subtle)]" />
                            {partner._count?.events ?? 0}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center whitespace-nowrap tabular-nums">
                          <span className="inline-flex items-center gap-1 text-[var(--foreground)] font-medium">
                            <KeyRound size={12} className="text-amber-500" />
                            {partner._count?.apiKeys ?? 0}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleOpenDetails(partner)}
                              aria-label={`Consulter la fiche de ${partner.name}`}
                              title="Fiche organisation"
                              className="p-1.5 rounded-lg border border-[var(--card-border)] hover:bg-[var(--input-bg)] text-[var(--text-muted)]"
                            >
                              <Eye size={14} />
                            </button>
                            {partner.status !== 'VERIFIED' && (
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => openActionModal(partner, 'VERIFY')}
                                leftIcon={<ShieldCheck size={12} />}
                              >
                                Valider
                              </Button>
                            )}
                            {partner.status !== 'SUSPENDED' && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openActionModal(partner, 'SUSPEND')}
                                leftIcon={<Ban size={12} />}
                              >
                                Suspendre
                              </Button>
                            )}
                            {partner.status !== 'REJECTED' && (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => openActionModal(partner, 'REJECT')}
                                leftIcon={<XCircle size={12} />}
                              >
                                Rejeter
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalCount={total}
              pageSize={PAGE_LIMIT}
              onPageChange={setPage}
              isLoading={isLoading}
              itemLabel="organisations"
            />
          </>
        )}
      </div>

      {/* Modale Fiche Organisation */}
      <Modal
        isOpen={Boolean(detailPartner)}
        onClose={() => setDetailPartner(null)}
        title={detailPartner?.name || 'Fiche organisation'}
        subtitle={
          detailPartner
            ? `${PARTNER_TYPE_LABELS[detailPartner.type] || detailPartner.type} · /partners/${detailPartner.slug}`
            : undefined
        }
        maxWidth="2xl"
        footer={
          detailPartner ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDetailPartner(null)}>
                Fermer
              </Button>
              {detailPartner.status !== 'VERIFIED' && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    const p = detailPartner;
                    setDetailPartner(null);
                    openActionModal(p, 'VERIFY');
                  }}
                >
                  Valider l’organisation
                </Button>
              )}
            </div>
          ) : undefined
        }
      >
        {detailPartner && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {getPartnerStatusBadge(detailPartner.status)}
              {isLoadingDetail && (
                <span className="inline-flex items-center gap-1.5 text-[var(--text-subtle)]">
                  <RefreshCw size={12} className="animate-spin" />
                  Actualisation des détails...
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--input-bg)]">
              <div>
                <span className="text-[11px] text-[var(--text-subtle)] block">E-mail</span>
                <span className="font-medium text-[var(--foreground)]">
                  {detailPartner.email}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--text-subtle)] block">
                  Téléphone
                </span>
                <span className="font-medium text-[var(--foreground)]">
                  {detailPartner.phone || 'Non renseigné'}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--text-subtle)] block">
                  Site web
                </span>
                {detailPartner.websiteUrl ? (
                  <a
                    href={detailPartner.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[var(--accent-text)] hover:underline inline-flex items-center gap-1"
                  >
                    {detailPartner.websiteUrl}
                    <ExternalLink size={11} />
                  </a>
                ) : (
                  <span className="text-[var(--text-muted)]">Aucun</span>
                )}
              </div>
              <div>
                <span className="text-[11px] text-[var(--text-subtle)] block">
                  Date d’inscription
                </span>
                <span className="font-medium text-[var(--foreground)]">
                  {new Date(detailPartner.createdAt).toLocaleDateString('fr-FR')}
                </span>
              </div>
            </div>

            {detailPartner.description && (
              <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--input-bg)] space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-[var(--text-subtle)] font-semibold">
                  Présentation
                </span>
                <p className="text-[var(--foreground)] leading-relaxed whitespace-pre-line">
                  {detailPartner.description}
                </p>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center">
                <span className="text-[11px] text-[var(--text-subtle)] block">
                  Événements
                </span>
                <span className="text-lg font-bold font-mono text-[var(--foreground)]">
                  {detailPartner._count?.events ?? 0}
                </span>
              </div>
              <div className="p-3 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center">
                <span className="text-[11px] text-[var(--text-subtle)] block">
                  Clés API
                </span>
                <span className="text-lg font-bold font-mono text-[var(--foreground)]">
                  {detailPartner._count?.apiKeys ?? 0}
                </span>
              </div>
              <div className="p-3 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center">
                <span className="text-[11px] text-[var(--text-subtle)] block">
                  Campagnes
                </span>
                <span className="text-lg font-bold font-mono text-[var(--foreground)]">
                  {detailPartner._count?.marketingRequests ?? 0}
                </span>
              </div>
            </div>

            {detailPartner.rejectionReason && (
              <div className="p-3 rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300">
                <strong>Motif consigné :</strong> {detailPartner.rejectionReason}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Modale Décision de Modération */}
      <Modal
        isOpen={Boolean(selectedPartner && modalAction)}
        onClose={() => {
          if (!isSubmitting) {
            setSelectedPartner(null);
            setModalAction(null);
            setRejectionReason('');
          }
        }}
        title={
          modalAction === 'VERIFY'
            ? 'Valider l’organisation partenaire'
            : modalAction === 'SUSPEND'
            ? 'Suspendre le compte partenaire'
            : 'Rejeter le dossier partenaire'
        }
        subtitle={
          selectedPartner
            ? `${selectedPartner.name} (${selectedPartner.email})`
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
                setSelectedPartner(null);
                setModalAction(null);
                setRejectionReason('');
              }}
            >
              Annuler
            </Button>
            <Button
              variant={modalAction === 'REJECT' ? 'danger' : 'primary'}
              size="sm"
              isLoading={isSubmitting}
              onClick={() => void handleAction()}
            >
              {modalAction === 'VERIFY'
                ? 'Confirmer la validation'
                : modalAction === 'SUSPEND'
                ? 'Confirmer la suspension'
                : 'Confirmer le rejet'}
            </Button>
          </div>
        }
      >
        {modalAction === 'VERIFY' && (
          <p className="text-xs leading-relaxed p-3.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300">
            En validant ce partenaire, il pourra accéder à son espace organisateur, générer
            des clés API Live et soumettre des événements pour modération.
          </p>
        )}

        {modalAction === 'SUSPEND' && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed p-3.5 rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-300">
              La suspension révoque temporairement l’accès à l’API Partenaires et met en
              pause la synchronisation de ses événements publics.
            </p>
            <div>
              <label
                htmlFor="partner-suspend-reason"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Motif interne ou explicatif (facultatif)
              </label>
              <textarea
                id="partner-suspend-reason"
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Ex. Anomalie technique ou vérification complémentaire requise..."
                className="w-full p-2.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder-[var(--text-subtle)] outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>
        )}

        {modalAction === 'REJECT' && (
          <div>
            <label
              htmlFor="partner-reject-reason"
              className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
            >
              Motif du rejet (obligatoire) *
            </label>
            <textarea
              id="partner-reject-reason"
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Ex. Justificatif d’association manquant ou coordonnées non vérifiables..."
              className="w-full p-2.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder-[var(--text-subtle)] outline-none focus:border-[var(--accent)]"
            />
          </div>
        )}
      </Modal>
    </AdminShell>
  );
}
