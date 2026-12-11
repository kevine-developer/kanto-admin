'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Copy, Loader2, Search } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/lib/hooks/useToast';
import {
  emailsService,
  EmailLogItem,
  EmailStats,
  EmailDeliveryStatus,
  EmailSuppressionItem,
} from '@/services/emails.service';

type EmailsTab = 'history' | 'suppressions';
type PeriodFilter = 'ALL' | 'TODAY' | '7D' | '30D';

const STATUS_META: Record<
  EmailDeliveryStatus,
  { label: string; tone: 'accent' | 'danger' | 'warning' | 'neutral' }
> = {
  PENDING: { label: 'En attente', tone: 'neutral' },
  ACCEPTED: { label: 'Accepté Resend', tone: 'neutral' },
  SENT: { label: 'Expédié', tone: 'neutral' },
  DELIVERED: { label: 'Livré', tone: 'accent' },
  DELIVERY_DELAYED: { label: 'Retardé', tone: 'warning' },
  BOUNCED: { label: 'Rebond / Rejeté', tone: 'danger' },
  COMPLAINED: { label: 'Plainte spam', tone: 'danger' },
  FAILED: { label: 'Échec', tone: 'danger' },
};

const TEMPLATE_LABELS: Record<string, string> = {
  WELCOME: 'Bienvenue',
  VERIFICATION: 'Vérification e-mail',
  PASSWORD_RESET: 'Mot de passe oublié',
  SECURITY_CHANGE: 'Sécurité du compte',
  BETA_TESTER_REGISTRATION: 'Bêta — Candidature',
  BETA_TESTER_INVITATION: 'Bêta — Invitation',
  CONTRIBUTION_APPROVED: 'Contribution publiée',
  CONTRIBUTION_STATUS_UPDATE: 'Statut contribution',
  MODERATION_ALERT: 'Alerte modération',
  VIP_GRANTED: 'VIP — Attribution',
  VIP_EXTENDED: 'VIP — Prolongation',
  VIP_EXPIRING_SOON: 'VIP — Expiration imminente',
  VIP_EXPIRED: 'VIP — Expiré',
  USER_BANNED: 'Compte suspendu',
  USER_UNBANNED: 'Compte réactivé',
  ACCOUNT_DELETION: 'Suppression RGPD',
  TRANSACTIONAL: 'Transactionnel',
};

const SUPPRESSION_REASON_LABELS: Record<string, string> = {
  BOUNCE_PERMANENT: 'Rebond permanent (Hard Bounce)',
  COMPLAINT: 'Plainte pour spam',
};

const INITIAL_STATS: EmailStats = {
  total: 0,
  statusCounts: {
    pending: 0,
    accepted: 0,
    sent: 0,
    delivered: 0,
    delayed: 0,
    bounced: 0,
    complained: 0,
    failed: 0,
  },
  suppressionsCount: 0,
  deliveryRate: 100,
  bounceRate: 0,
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

function getDateRangeFromPeriod(period: PeriodFilter): { startDate?: string; endDate?: string } {
  if (period === 'ALL') return {};
  const now = new Date();
  const start = new Date(now);
  if (period === 'TODAY') {
    start.setHours(0, 0, 0, 0);
  } else if (period === '7D') {
    start.setDate(start.getDate() - 7);
  } else if (period === '30D') {
    start.setDate(start.getDate() - 30);
  }
  return {
    startDate: start.toISOString(),
    endDate: now.toISOString(),
  };
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function canRetryEmail(log: EmailLogItem): boolean {
  return (
    log.status === 'FAILED' ||
    (log.status === 'BOUNCED' && log.bounceType === 'Transient')
  );
}

export default function EmailsAdminPage() {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [activeTab, setActiveTab] = useState<EmailsTab>('history');

  // Métriques globales Resend
  const [stats, setStats] = useState<EmailStats>(INITIAL_STATS);

  // Historique des e-mails
  const [emails, setEmails] = useState<EmailLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [emailsError, setEmailsError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<EmailDeliveryStatus | 'ALL'>('ALL');
  const [selectedTemplate, setSelectedTemplate] = useState<string>('ALL');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('ALL');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Liste d'exclusion / suppressions
  const [suppressions, setSuppressions] = useState<EmailSuppressionItem[]>([]);
  const [isSuppressionsLoading, setIsSuppressionsLoading] = useState(false);
  const [suppressionsError, setSuppressionsError] = useState<string | null>(null);
  const [suppressionSearch, setSuppressionSearch] = useState('');
  const [suppressionSearchDebounced, setSuppressionSearchDebounced] = useState('');
  const [suppressionPage, setSuppressionPage] = useState(1);
  const [suppressionTotal, setSuppressionTotal] = useState(0);
  const [suppressionTotalPages, setSuppressionTotalPages] = useState(1);
  const [removeTargetEmail, setRemoveTargetEmail] = useState<string | null>(null);
  const [isRemovingSuppression, setIsRemovingSuppression] = useState(false);

  // Détail & relance
  const [detailEmail, setDetailEmail] = useState<EmailLogItem | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  // Debounce recherches
  useEffect(() => {
    if (search === searchDebounced) return;
    const timer = setTimeout(() => {
      setSearchDebounced(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, searchDebounced]);

  useEffect(() => {
    if (suppressionSearch === suppressionSearchDebounced) return;
    const timer = setTimeout(() => {
      setSuppressionSearchDebounced(suppressionSearch);
      setSuppressionPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [suppressionSearch, suppressionSearchDebounced]);

  const loadStats = useCallback(async () => {
    try {
      const statsData = await emailsService.getEmailStats();
      if (statsData) setStats(statsData);
    } catch {
      // Erreur remontée via les flux principaux si nécessaire
    }
  }, []);

  const loadEmails = useCallback(async () => {
    setIsLoading(true);
    setEmailsError(null);
    try {
      const { startDate, endDate } = getDateRangeFromPeriod(periodFilter);
      const emailData = await emailsService.getEmails({
        status: selectedStatus,
        templateType: selectedTemplate,
        search: searchDebounced.trim() || undefined,
        startDate,
        endDate,
        page,
        limit: 20,
      });

      setEmails(emailData?.items || []);
      setTotalCount(emailData?.pagination?.total ?? emailData?.items?.length ?? 0);
      setTotalPages(emailData?.pagination?.totalPages || 1);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Impossible de charger les e-mails.';
      setEmailsError(msg);
      toastRef.current.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [page, periodFilter, searchDebounced, selectedStatus, selectedTemplate]);

  const loadSuppressions = useCallback(async () => {
    setIsSuppressionsLoading(true);
    setSuppressionsError(null);
    try {
      const data = await emailsService.getSuppressions({
        search: suppressionSearchDebounced.trim() || undefined,
        page: suppressionPage,
        limit: 20,
      });
      setSuppressions(data?.items || []);
      setSuppressionTotal(data?.pagination?.total ?? data?.items?.length ?? 0);
      setSuppressionTotalPages(data?.pagination?.totalPages || 1);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Impossible de charger la liste d’exclusion.';
      setSuppressionsError(msg);
      toastRef.current.error(msg);
    } finally {
      setIsSuppressionsLoading(false);
    }
  }, [suppressionPage, suppressionSearchDebounced]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    if (activeTab === 'history') {
      loadEmails();
    } else {
      loadSuppressions();
    }
  }, [activeTab, loadEmails, loadSuppressions]);

  const handleRefresh = async () => {
    await Promise.all([
      loadStats(),
      activeTab === 'history' ? loadEmails() : loadSuppressions(),
    ]);
  };

  const handleOpenDetail = async (log: EmailLogItem) => {
    setDetailEmail(log);
    try {
      setIsDetailLoading(true);
      const full = await emailsService.getEmailDetail(log.id);
      if (full) setDetailEmail(full);
    } catch {
      // Conserve l'aperçu issu de la liste si l'appel de détail échoue
    } finally {
      setIsDetailLoading(false);
    }
  };

  const handleRetry = async (log: EmailLogItem) => {
    if (log.status === 'DELIVERED') {
      toast.error('Ce message est déjà indiqué comme livré.');
      return;
    }

    setRetryingId(log.id);
    try {
      await emailsService.retryEmail(log.id);
      toast.success(`Relance programmée vers ${log.recipient}.`);
      await Promise.all([loadEmails(), loadStats()]);
      if (detailEmail?.id === log.id) {
        const updated = await emailsService.getEmailDetail(log.id);
        setDetailEmail(updated);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Échec de la relance.');
    } finally {
      setRetryingId(null);
    }
  };

  const handleConfirmRemoveSuppression = async () => {
    if (!removeTargetEmail) return;
    try {
      setIsRemovingSuppression(true);
      await emailsService.removeSuppression(removeTargetEmail);
      toast.success(`Adresse ${removeTargetEmail} réintégrée.`);
      setRemoveTargetEmail(null);
      await Promise.all([loadSuppressions(), loadStats()]);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la réintégration.');
    } finally {
      setIsRemovingSuppression(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copié.`);
  };

  const hasHistoryFilters =
    selectedStatus !== 'ALL' ||
    selectedTemplate !== 'ALL' ||
    periodFilter !== 'ALL' ||
    search.trim().length > 0;

  const handleResetHistoryFilters = () => {
    setSelectedStatus('ALL');
    setSelectedTemplate('ALL');
    setPeriodFilter('ALL');
    setSearch('');
    setSearchDebounced('');
    setPage(1);
  };

  return (
    <AdminShell>
      <div className="w-full space-y-5 pb-10">
        <PageHeader
          title="E-mails Transactionnels"
          description="Supervision de la délivrabilité Resend, traçabilité des envois et protection de la réputation du domaine."
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isLoading || isSuppressionsLoading}
            >
              Actualiser
            </Button>
          }
        />

        {/* 4 KPIs synthétiques responsive */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Taux de livraison</div>
            <div className="text-lg font-semibold font-mono text-[var(--accent-text)] mt-0.5">
              {stats.deliveryRate}%
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              {stats.statusCounts.delivered} livré(s) sur {stats.total}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">En cours &amp; Expédiés</div>
            <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
              {stats.statusCounts.accepted + stats.statusCounts.sent}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              {stats.statusCounts.pending} en attente · {stats.statusCounts.delayed} retardé(s)
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Rejets &amp; Échecs</div>
            <div
              className={`text-lg font-semibold font-mono mt-0.5 ${
                stats.statusCounts.bounced + stats.statusCounts.failed > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-[var(--foreground)]'
              }`}
            >
              {stats.statusCounts.bounced + stats.statusCounts.failed}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              Taux de rebond : {stats.bounceRate}%
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Liste d’exclusion</div>
            <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
              {stats.suppressionsCount}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              {stats.statusCounts.complained} plainte(s) spam
            </div>
          </div>
        </div>

        {/* Navigation par onglets accessible */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--card-border)] pb-3">
          <div
            role="tablist"
            aria-label="Vues des e-mails transactionnels"
            className="inline-flex items-center p-1 rounded-lg border border-[var(--card-border)] bg-[var(--card)] gap-1 self-start"
          >
            <button
              id="tab-emails-history"
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              aria-controls="panel-emails-history"
              onClick={() => setActiveTab('history')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer flex items-center gap-2 ${
                activeTab === 'history'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              <span>Historique des envois</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                  activeTab === 'history'
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--input-bg)] text-[var(--text-muted)]'
                }`}
              >
                {stats.total}
              </span>
            </button>

            <button
              id="tab-emails-suppressions"
              type="button"
              role="tab"
              aria-selected={activeTab === 'suppressions'}
              aria-controls="panel-emails-suppressions"
              onClick={() => setActiveTab('suppressions')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer flex items-center gap-2 ${
                activeTab === 'suppressions'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              <span>Liste d’exclusion</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                  activeTab === 'suppressions'
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--input-bg)] text-[var(--text-muted)]'
                }`}
              >
                {stats.suppressionsCount}
              </span>
            </button>
          </div>

          <p className="text-[11px] text-[var(--text-muted)]">
            {activeTab === 'history'
              ? 'Suivi temps réel des webhooks Resend et relance des échecs.'
              : 'Adresses écartées en amont après rebond permanent ou plainte spam.'}
          </p>
        </div>

        {/* ── ONGLET 1 : HISTORIQUE DES ENVOIS ─────────────────────────────── */}
        {activeTab === 'history' && (
          <div
            id="panel-emails-history"
            role="tabpanel"
            aria-labelledby="tab-emails-history"
            className="space-y-4"
          >
            {/* Filtres */}
            <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_180px_190px_150px_auto] gap-2.5 items-center">
              <div className="relative">
                <Search
                  size={14}
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
                />
                <input
                  type="search"
                  aria-label="Rechercher un e-mail par destinataire, objet ou ID Resend"
                  placeholder="Destinataire, objet ou ID Resend…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <select
                aria-label="Filtrer par statut Resend"
                value={selectedStatus}
                onChange={(e) => {
                  setSelectedStatus(e.target.value as EmailDeliveryStatus | 'ALL');
                  setPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
              >
                <option value="ALL">Tous statuts</option>
                {Object.entries(STATUS_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrer par modèle d’e-mail"
                value={selectedTemplate}
                onChange={(e) => {
                  setSelectedTemplate(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
              >
                <option value="ALL">Tous modèles</option>
                {Object.entries(TEMPLATE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrer par période"
                value={periodFilter}
                onChange={(e) => {
                  setPeriodFilter(e.target.value as PeriodFilter);
                  setPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
              >
                <option value="ALL">Toutes dates</option>
                <option value="TODAY">Aujourd’hui</option>
                <option value="7D">7 derniers jours</option>
                <option value="30D">30 derniers jours</option>
              </select>

              {hasHistoryFilters && (
                <Button variant="outline" size="sm" onClick={handleResetHistoryFilters}>
                  Réinitialiser
                </Button>
              )}
            </div>

            {/* Tableau / Cartes */}
            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
              {isLoading ? (
                <div className="py-16 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
                  <span>Chargement des e-mails…</span>
                </div>
              ) : emailsError && emails.length === 0 ? (
                <div className="py-14 px-4 text-center space-y-2">
                  <p className="text-xs text-red-600 dark:text-red-400">{emailsError}</p>
                  <Button variant="outline" size="sm" onClick={loadEmails}>
                    Réessayer
                  </Button>
                </div>
              ) : emails.length === 0 ? (
                <div className="py-16 px-4 text-center text-xs text-[var(--text-muted)]">
                  Aucun e-mail ne correspond à ces critères.
                </div>
              ) : (
                <>
                  {/* Vue mobile (< md) */}
                  <div className="divide-y divide-[var(--card-border)] md:hidden">
                    {emails.map((log) => {
                      const statusCfg = STATUS_META[log.status] || STATUS_META.PENDING;
                      const templateName = TEMPLATE_LABELS[log.templateType] || log.templateType;
                      return (
                        <div key={log.id} className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getStatusClasses(
                                statusCfg.tone,
                              )}`}
                            >
                              {statusCfg.label}
                            </span>
                            <span className="text-[11px] font-mono text-[var(--text-muted)]">
                              {formatDateTime(log.createdAt)}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-[var(--foreground)] truncate">
                            {log.recipient}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate">
                            {templateName} · {log.subject}
                          </div>
                          <div className="flex items-center justify-end gap-3 pt-1">
                            {canRetryEmail(log) && (
                              <button
                                type="button"
                                disabled={retryingId === log.id}
                                onClick={() => handleRetry(log)}
                                className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer disabled:opacity-50"
                              >
                                Relancer
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(log)}
                              className="text-xs font-semibold text-[var(--foreground)] hover:underline cursor-pointer"
                            >
                              Détails
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tableau tablette & bureau (md+) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)] font-semibold text-[11px]">
                          <th className="px-4 py-2.5">Destinataire</th>
                          <th className="px-4 py-2.5">Modèle &amp; Objet</th>
                          <th className="px-4 py-2.5">Statut Resend</th>
                          <th className="px-4 py-2.5">Date</th>
                          <th className="px-4 py-2.5 text-center">Essais</th>
                          <th className="px-4 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--card-border)]">
                        {emails.map((log) => {
                          const statusCfg = STATUS_META[log.status] || STATUS_META.PENDING;
                          const templateName = TEMPLATE_LABELS[log.templateType] || log.templateType;

                          return (
                            <tr
                              key={log.id}
                              className="hover:bg-[var(--card-hover)] transition-colors"
                            >
                              <td className="px-4 py-3 align-top max-w-[220px]">
                                <div className="font-medium text-[var(--foreground)] truncate">
                                  {log.recipient}
                                </div>
                                {log.recipientName && (
                                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                                    {log.recipientName}
                                  </div>
                                )}
                                {log.resendId && (
                                  <div className="flex items-center gap-1 text-[10px] font-mono text-[var(--text-subtle)] mt-0.5">
                                    <span className="truncate max-w-[140px]">{log.resendId}</span>
                                    <button
                                      type="button"
                                      onClick={() => copyToClipboard(log.resendId!, 'ID Resend')}
                                      aria-label="Copier l’identifiant Resend"
                                      className="p-0.5 hover:text-[var(--foreground)] cursor-pointer"
                                    >
                                      <Copy size={11} />
                                    </button>
                                  </div>
                                )}
                              </td>

                              <td className="px-4 py-3 align-top max-w-xs">
                                <span className="inline-block px-2 py-0.5 text-[10px] font-medium rounded border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)] mb-1">
                                  {templateName}
                                </span>
                                <div
                                  className="text-[var(--foreground)] font-medium truncate"
                                  title={log.subject}
                                >
                                  {log.subject}
                                </div>
                                {log.errorReason && (
                                  <div
                                    className="text-[11px] text-red-600 dark:text-red-400 truncate mt-0.5"
                                    title={log.errorReason}
                                  >
                                    {log.errorReason}
                                  </div>
                                )}
                              </td>

                              <td className="px-4 py-3 whitespace-nowrap align-top">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${getStatusClasses(
                                    statusCfg.tone,
                                  )}`}
                                >
                                  {statusCfg.label}
                                </span>
                                {log.bounceType && (
                                  <div className="text-[10px] text-red-600 dark:text-red-400 mt-0.5">
                                    {log.bounceType}
                                    {log.bounceSubtype ? ` (${log.bounceSubtype})` : ''}
                                  </div>
                                )}
                              </td>

                              <td className="px-4 py-3 whitespace-nowrap align-top text-[11px] font-mono text-[var(--text-muted)]">
                                {formatDateTime(log.createdAt)}
                              </td>

                              <td className="px-4 py-3 text-center align-top font-mono font-semibold text-[var(--foreground)]">
                                {log.attempts}
                              </td>

                              <td className="px-4 py-3 text-right align-top whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  {canRetryEmail(log) && (
                                    <button
                                      type="button"
                                      disabled={retryingId === log.id}
                                      onClick={() => handleRetry(log)}
                                      className="px-2 py-1 rounded text-[11px] font-semibold border border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent-text)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                                    >
                                      {retryingId === log.id ? 'Relance…' : 'Relancer'}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenDetail(log)}
                                    className="px-2 py-1 rounded text-[11px] font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-light)] cursor-pointer"
                                  >
                                    Détails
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
                      currentPage={page}
                      totalPages={totalPages}
                      totalCount={totalCount}
                      pageSize={20}
                      onPageChange={setPage}
                      isLoading={isLoading}
                      itemLabel="e-mails"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ── ONGLET 2 : LISTE D'EXCLUSION ─────────────────────────────────── */}
        {activeTab === 'suppressions' && (
          <div
            id="panel-emails-suppressions"
            role="tabpanel"
            aria-labelledby="tab-emails-suppressions"
            className="space-y-4"
          >
            <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <p className="text-xs text-[var(--text-muted)] max-w-2xl leading-relaxed">
                Les adresses ci-dessous sont écartées automatiquement après un rebond permanent ou une plainte pour spam afin de préserver la réputation du domaine d’envoi sur Resend.
              </p>

              <div className="relative w-full md:w-72 shrink-0">
                <Search
                  size={14}
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
                />
                <input
                  type="search"
                  aria-label="Rechercher une adresse e-mail exclue"
                  placeholder="Rechercher une adresse bloquée…"
                  value={suppressionSearch}
                  onChange={(e) => setSuppressionSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
              {isSuppressionsLoading ? (
                <div className="py-16 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
                  <span>Chargement de la liste d’exclusion…</span>
                </div>
              ) : suppressionsError && suppressions.length === 0 ? (
                <div className="py-14 px-4 text-center space-y-2">
                  <p className="text-xs text-red-600 dark:text-red-400">{suppressionsError}</p>
                  <Button variant="outline" size="sm" onClick={loadSuppressions}>
                    Réessayer
                  </Button>
                </div>
              ) : suppressions.length === 0 ? (
                <div className="py-14 px-4 text-center text-xs text-[var(--text-muted)]">
                  Aucune adresse bloquée actuellement.
                </div>
              ) : (
                <>
                  {/* Mobile */}
                  <div className="divide-y divide-[var(--card-border)] md:hidden">
                    {suppressions.map((item) => (
                      <div key={item.id} className="p-4 space-y-2">
                        <div className="font-mono text-xs font-semibold text-[var(--foreground)]">
                          {item.email}
                        </div>
                        <div className="text-[11px] text-red-600 dark:text-red-400">
                          {SUPPRESSION_REASON_LABELS[item.reason] || item.reason}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-1">
                          <span>{formatDateTime(item.createdAt)}</span>
                          <button
                            type="button"
                            onClick={() => setRemoveTargetEmail(item.email)}
                            className="font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                          >
                            Réintégrer
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Tablette & Bureau */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)] font-semibold text-[11px]">
                          <th className="px-4 py-2.5">Adresse e-mail</th>
                          <th className="px-4 py-2.5">Motif d’exclusion</th>
                          <th className="px-4 py-2.5">Détails</th>
                          <th className="px-4 py-2.5">Date</th>
                          <th className="px-4 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--card-border)]">
                        {suppressions.map((item) => (
                          <tr
                            key={item.id}
                            className="hover:bg-[var(--card-hover)] transition-colors"
                          >
                            <td className="px-4 py-3 font-mono font-medium text-[var(--foreground)]">
                              {item.email}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold border bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25">
                                {SUPPRESSION_REASON_LABELS[item.reason] || item.reason}
                              </span>
                            </td>
                            <td
                              className="px-4 py-3 text-[var(--text-muted)] max-w-sm truncate"
                              title={item.details || ''}
                            >
                              {item.details || '—'}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-[var(--text-muted)]">
                              {formatDateTime(item.createdAt)}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setRemoveTargetEmail(item.email)}
                                className="px-2.5 py-1 rounded text-[11px] font-semibold border border-[var(--card-border)] bg-[var(--input-bg)] hover:bg-[var(--card-hover)] text-[var(--foreground)] cursor-pointer"
                              >
                                Réintégrer
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="px-4 pb-4">
                    <Pagination
                      currentPage={suppressionPage}
                      totalPages={suppressionTotalPages}
                      totalCount={suppressionTotal}
                      pageSize={20}
                      onPageChange={setSuppressionPage}
                      isLoading={isSuppressionsLoading}
                      itemLabel="exclusions"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modale détail e-mail & chronologie webhooks Resend */}
      <Modal
        isOpen={detailEmail !== null}
        onClose={() => setDetailEmail(null)}
        title="Détails du message transactionnel"
        subtitle={detailEmail ? `Identifiant : ${detailEmail.id}` : undefined}
        maxWidth="2xl"
        footer={
          detailEmail && (
            <div className="flex items-center justify-between gap-3 w-full">
              <span className="text-[11px] text-[var(--text-muted)]">
                Créé le {formatDateTime(detailEmail.createdAt)}
              </span>
              <div className="flex items-center gap-2">
                {canRetryEmail(detailEmail) && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    isLoading={retryingId === detailEmail.id}
                    onClick={() => handleRetry(detailEmail)}
                  >
                    Relancer ce message
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDetailEmail(null)}
                >
                  Fermer
                </Button>
              </div>
            </div>
          )
        }
      >
        {detailEmail && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]">
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">Destinataire</div>
                <div className="font-semibold text-[var(--foreground)] mt-0.5 break-all">
                  {detailEmail.recipient}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">Expéditeur</div>
                <div className="font-mono text-[11px] text-[var(--foreground)] mt-0.5 break-all">
                  {detailEmail.from}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">Objet</div>
                <div className="font-medium text-[var(--foreground)] mt-0.5">
                  {detailEmail.subject}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">Identifiant Resend</div>
                <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--foreground)] mt-0.5">
                  <span className="truncate">{detailEmail.resendId || 'Non attribué'}</span>
                  {detailEmail.resendId && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(detailEmail.resendId!, 'ID Resend')}
                      aria-label="Copier l’identifiant Resend"
                      className="p-0.5 text-[var(--text-muted)] hover:text-[var(--foreground)] cursor-pointer"
                    >
                      <Copy size={12} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border border-[var(--card-border)]">
              <div className="flex items-center gap-2">
                <span className="text-[var(--text-muted)]">Statut :</span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${getStatusClasses(
                    (STATUS_META[detailEmail.status] || STATUS_META.PENDING).tone,
                  )}`}
                >
                  {(STATUS_META[detailEmail.status] || STATUS_META.PENDING).label}
                </span>
                {isDetailLoading && <Loader2 size={12} className="animate-spin text-[var(--accent)]" />}
              </div>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                Tentatives : {detailEmail.attempts}
              </span>
            </div>

            {detailEmail.errorReason && (
              <div className="p-3 rounded-lg border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400">
                <div className="font-semibold mb-0.5">Motif de rejet / échec</div>
                <div className="text-[11px]">{detailEmail.errorReason}</div>
              </div>
            )}

            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                Chronologie des événements
              </h4>
              {!detailEmail.events || detailEmail.events.length === 0 ? (
                <div className="p-4 text-center text-[var(--text-muted)] border border-dashed border-[var(--card-border)] rounded-lg">
                  Aucun événement webhook reçu pour ce message.
                </div>
              ) : (
                <div className="relative pl-5 space-y-3 border-l border-[var(--card-border)] ml-1.5">
                  {detailEmail.events.map((ev, idx) => (
                    <div key={`${ev.type}-${idx}`} className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[25px] top-1 w-2.5 h-2.5 rounded-full bg-[var(--accent)]"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[var(--foreground)]">{ev.type}</span>
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {formatDateTime(ev.at)}
                        </span>
                      </div>
                      {ev.note && (
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{ev.note}</div>
                      )}
                      {ev.error && (
                        <div className="text-[11px] text-red-600 dark:text-red-400 mt-0.5">
                          {ev.error}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {detailEmail.metadata && Object.keys(detailEmail.metadata).length > 0 && (
              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Métadonnées
                </h4>
                <pre className="p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] text-[11px] font-mono text-[var(--foreground)] overflow-x-auto max-h-48">
                  {JSON.stringify(detailEmail.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Modale confirmation réintégration suppression */}
      <ConfirmModal
        isOpen={removeTargetEmail !== null}
        onClose={() => setRemoveTargetEmail(null)}
        onConfirm={handleConfirmRemoveSuppression}
        title="Réintégrer cette adresse e-mail ?"
        description={
          removeTargetEmail
            ? `L’adresse « ${removeTargetEmail} » pourra de nouveau recevoir des e-mails transactionnels. Ne confirmez que si le problème de boîte a été corrigé.`
            : ''
        }
        confirmText="Réintégrer"
        variant="warning"
        isLoading={isRemovingSuppression}
      />
    </AdminShell>
  );
}
