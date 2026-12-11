'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, ConfirmModal, Modal } from '@/components/ui';
import { useToast } from '@/lib/hooks/useToast';
import { contributionsService } from '@/services/contributions.service';
import {
  ContributionItem,
  ContributionStats,
  ContentReport,
  ContributionCategory,
  ContributionAuditLog,
} from '@/types/contribution';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Search,
  RefreshCw,
  User,
  Calendar,
  ThumbsUp,
  ThumbsDown,
  ShieldAlert,
  Trash2,
  BookOpen,
  ScrollText,
  Mic,
  Quote,
  Copy,
  History,
  FileEdit,
  Flag,
  RotateCcw,
} from 'lucide-react';

type TabType = 'pending' | 'duplicates' | 'reports';

const CATEGORY_CONFIG: Record<
  ContributionCategory,
  { label: string; icon: React.ElementType }
> = {
  KABARY: { label: 'Kabary', icon: Mic },
  PROVERBE: { label: 'Proverbe', icon: ScrollText },
  CITATION: { label: 'Citation', icon: Quote },
  CONTE: { label: 'Conte', icon: BookOpen },
};

/**
 * Page de modération des contributions citoyennes, doublons et signalements d'abus.
 */
export default function AdminContributionsPage() {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [activeTab, setActiveTab] = useState<TabType>('pending');
  const [contributions, setContributions] = useState<ContributionItem[]>([]);
  const [reports, setReports] = useState<ContentReport[]>([]);
  const [stats, setStats] = useState<ContributionStats>({
    totalPending: 0,
    totalApproved: 0,
    totalRejected: 0,
    totalReportsPending: 0,
    approvedThisWeek: 0,
    weeklyTarget: 10,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [moderationFilter, setModerationFilter] = useState<'ALL' | 'FLAGGED' | 'CLEAN'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED'>('ALL');

  const [actionModal, setActionModal] = useState<{
    isOpen: boolean;
    item: ContributionItem | null;
    type: 'REJECT' | 'REQUEST_CHANGES';
    reason: string;
  } | null>(null);

  const [auditModal, setAuditModal] = useState<{
    isOpen: boolean;
    item: ContributionItem | null;
    logs: ContributionAuditLog[];
    isLoading: boolean;
  } | null>(null);

  const [confirmModalState, setConfirmModalState] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText?: string;
    variant?: 'primary' | 'danger' | 'warning';
    action: () => Promise<void>;
  } | null>(null);

  const [disputeModal, setDisputeModal] = useState<{
    isOpen: boolean;
    item: ContributionItem | null;
    approve: boolean;
    note: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [pendingRes, statsRes, reportsRes] = await Promise.allSettled([
        contributionsService.getPending(),
        contributionsService.getStats(),
        contributionsService.getReports(),
      ]);

      if (pendingRes.status === 'fulfilled') {
        setContributions(pendingRes.value);
      }
      if (statsRes.status === 'fulfilled') {
        setStats(statsRes.value);
      }
      if (reportsRes.status === 'fulfilled') {
        setReports(reportsRes.value);
      }

      if (
        pendingRes.status === 'rejected' &&
        statsRes.status === 'rejected' &&
        reportsRes.status === 'rejected'
      ) {
        const msg = 'Impossible de charger les données de modération.';
        setErrorMessage(msg);
        toastRef.current.error(msg);
      }
    } catch {
      const msg = 'Impossible de charger les données de modération.';
      setErrorMessage(msg);
      toastRef.current.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleApprove = (item: ContributionItem) => {
    setConfirmModalState({
      isOpen: true,
      title: 'Approuver la contribution',
      description: `Confirmez-vous l'approbation et l'intégration au catalogue officiel de la proposition de « ${item.userName || 'un membre'} » ? (+50 XP attribués)`,
      confirmText: 'Approuver et publier',
      variant: 'primary',
      action: async () => {
        try {
          setIsProcessing(item.id);
          await contributionsService.validate(item.id, true);
          toastRef.current.success(
            `La contribution « ${item.title || item.content.slice(0, 30)} » a été approuvée et publiée.`,
          );
          setContributions((prev) => prev.filter((c) => c.id !== item.id));
          const newStats = await contributionsService.getStats();
          setStats(newStats);
        } catch (err: unknown) {
          toastRef.current.error(
            err instanceof Error ? err.message : 'Erreur lors de l’approbation.',
          );
        } finally {
          setIsProcessing(null);
          setConfirmModalState(null);
        }
      },
    });
  };

  const handleSubmitDecision = async () => {
    if (!actionModal || !actionModal.item) return;
    if (!actionModal.reason.trim()) {
      toastRef.current.error('Veuillez spécifier un motif ou des consignes pour le contributeur.');
      return;
    }

    const item = actionModal.item;
    const isRequestChanges = actionModal.type === 'REQUEST_CHANGES';

    try {
      setIsProcessing(item.id);
      await contributionsService.validate(
        item.id,
        false,
        actionModal.reason.trim(),
        isRequestChanges,
      );

      if (isRequestChanges) {
        toastRef.current.info(
          `Des modifications ont été demandées à l'auteur pour « ${item.title || item.content.slice(0, 30)} ».`,
        );
      } else {
        toastRef.current.success(
          `La proposition a été rejetée. Le motif a été transmis à l'auteur.`,
        );
      }

      setContributions((prev) => prev.filter((c) => c.id !== item.id));
      setActionModal(null);
      const newStats = await contributionsService.getStats();
      setStats(newStats);
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Erreur lors de l’enregistrement de la décision.',
      );
    } finally {
      setIsProcessing(null);
    }
  };

  const handleOpenAuditModal = async (item: ContributionItem) => {
    setAuditModal({ isOpen: true, item, logs: [], isLoading: true });
    try {
      const logs = await contributionsService.getAuditLogs(item.id);
      setAuditModal((prev) => (prev ? { ...prev, logs, isLoading: false } : null));
    } catch {
      setAuditModal((prev) => (prev ? { ...prev, isLoading: false } : null));
    }
  };

  const handleResolveReport = (report: ContentReport) => {
    setConfirmModalState({
      isOpen: true,
      title: 'Résoudre le signalement',
      description: `Confirmez-vous le traitement et la clôture définitive de ce signalement ?`,
      confirmText: 'Marquer comme résolu',
      variant: 'primary',
      action: async () => {
        try {
          setIsProcessing(report.id);
          await contributionsService.resolveReport(report.id);
          toastRef.current.success('Signalement marqué comme résolu.');
          setReports((prev) => prev.filter((r) => r.id !== report.id));
          const newStats = await contributionsService.getStats();
          setStats(newStats);
        } catch (err: unknown) {
          toastRef.current.error(
            err instanceof Error ? err.message : 'Erreur lors de la résolution.',
          );
        } finally {
          setIsProcessing(null);
          setConfirmModalState(null);
        }
      },
    });
  };

  const handleDeleteContribution = (item: ContributionItem) => {
    setConfirmModalState({
      isOpen: true,
      title: 'Supprimer la contribution',
      description: `Êtes-vous sûr de vouloir supprimer définitivement la proposition « ${item.title || item.content.slice(0, 30)} » ? Cette action est irréversible.`,
      confirmText: 'Supprimer',
      variant: 'danger',
      action: async () => {
        try {
          setIsProcessing(item.id);
          await contributionsService.deleteContribution(item.id);
          toastRef.current.success('Contribution supprimée définitivement.');
          setContributions((prev) => prev.filter((c) => c.id !== item.id));
          const newStats = await contributionsService.getStats();
          setStats(newStats);
        } catch (err: unknown) {
          toastRef.current.error(
            err instanceof Error ? err.message : 'Erreur lors de la suppression.',
          );
        } finally {
          setIsProcessing(null);
          setConfirmModalState(null);
        }
      },
    });
  };

  const handleConfirmDuplicate = (item: ContributionItem) => {
    setConfirmModalState({
      isOpen: true,
      title: 'Confirmer comme doublon',
      description: `Confirmer que cette contribution est un doublon ? Un compte à rebours de 24h sera déclenché et l'auteur recevra une notification lui permettant de déposer une réclamation avant suppression automatique.`,
      confirmText: 'Confirmer le doublon (24h)',
      variant: 'warning',
      action: async () => {
        try {
          setIsProcessing(item.id);
          const updated = await contributionsService.confirmDuplicate(item.id);
          toastRef.current.info(
            `Doublon confirmé pour « ${item.title || item.content.slice(0, 30)} ». Le compte à rebours de 24h a démarré.`,
          );
          setContributions((prev) =>
            prev.map((c) =>
              c.id === item.id
                ? {
                    ...c,
                    ...updated,
                    isDuplicateConfirmed: true,
                    markedForDeletionAt: updated.markedForDeletionAt,
                  }
                : c,
            ),
          );
        } catch (err: unknown) {
          toastRef.current.error(
            err instanceof Error ? err.message : 'Erreur lors de la confirmation du doublon.',
          );
        } finally {
          setIsProcessing(null);
          setConfirmModalState(null);
        }
      },
    });
  };

  const handlePurgeDuplicates = () => {
    setConfirmModalState({
      isOpen: true,
      title: 'Purger les doublons expirés',
      description:
        'Déclencher la suppression des doublons dont le délai de contestation de 24h est expiré sans réclamation en attente ?',
      confirmText: 'Purger maintenant',
      variant: 'warning',
      action: async () => {
        try {
          setIsProcessing('purge-duplicates');
          const res = await contributionsService.purgeExpiredDuplicates();
          toastRef.current.success(`${res.count} doublon(s) expiré(s) purgé(s).`);
          await loadData();
        } catch (err: unknown) {
          toastRef.current.error(
            err instanceof Error ? err.message : 'Erreur lors de la purge.',
          );
        } finally {
          setIsProcessing(null);
          setConfirmModalState(null);
        }
      },
    });
  };

  const handleResolveDispute = (item: ContributionItem, approve: boolean) => {
    const defaultNote = approve
      ? 'Réclamation acceptée par la modération'
      : 'Doublon confirmé après nouvel examen';
    setDisputeModal({
      isOpen: true,
      item,
      approve,
      note: defaultNote,
    });
  };

  const executeResolveDispute = async () => {
    if (!disputeModal || !disputeModal.item) return;
    const { item, approve, note } = disputeModal;

    try {
      setIsProcessing(item.id);
      const updated = await contributionsService.resolveDispute(item.id, approve, note);
      if (approve) {
        toastRef.current.success('Réclamation acceptée. La contribution a été rétablie.');
      } else {
        toastRef.current.info(
          'Réclamation rejetée. Le compte à rebours final de 24h a été réactivé.',
        );
      }
      setContributions((prev) =>
        prev.map((c) => (c.id === item.id ? { ...c, ...updated } : c)),
      );
      setDisputeModal(null);
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error
          ? err.message
          : 'Erreur lors du traitement de la contestation.',
      );
    } finally {
      setIsProcessing(null);
    }
  };

  const duplicateAlertsCount = useMemo(() => {
    return contributions.filter(
      (c) =>
        (c.duplicateScore && c.duplicateScore >= 0.65) ||
        c.isDuplicateConfirmed ||
        c.disputeStatus === 'PENDING',
    ).length;
  }, [contributions]);

  const filteredContributions = useMemo(() => {
    return contributions.filter((item) => {
      if (activeTab === 'duplicates') {
        const isDupCandidate =
          (item.duplicateScore && item.duplicateScore >= 0.65) ||
          item.isDuplicateConfirmed ||
          item.disputeStatus === 'PENDING';
        if (!isDupCandidate) return false;
      }

      if (statusFilter !== 'ALL' && item.status !== statusFilter) {
        return false;
      }
      if (moderationFilter === 'FLAGGED' && !item.moderationFlagged) {
        return false;
      }
      if (moderationFilter === 'CLEAN' && item.moderationFlagged) {
        return false;
      }

      const matchCat = selectedCategory === 'ALL' || item.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        item.title?.toLowerCase().includes(q) ||
        item.titleFr?.toLowerCase().includes(q) ||
        item.content?.toLowerCase().includes(q) ||
        item.contentFr?.toLowerCase().includes(q) ||
        item.author?.toLowerCase().includes(q) ||
        item.userName?.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [contributions, selectedCategory, searchQuery, activeTab, statusFilter, moderationFilter]);

  const moderationAlertsCount = useMemo(() => {
    return contributions.filter((c) => c.moderationFlagged).length;
  }, [contributions]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      selectedCategory !== 'ALL' ||
      statusFilter !== 'ALL' ||
      moderationFilter !== 'ALL',
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setStatusFilter('ALL');
    setModerationFilter('ALL');
  };

  const weeklyTarget = stats.weeklyTarget || 10;
  const weeklyProgressPercent = Math.min(
    100,
    Math.round((stats.approvedThisWeek / weeklyTarget) * 100),
  );

  return (
    <AdminShell>
      <div className="w-full space-y-5 pb-8">
        <PageHeader
          title="Modération des Contributions"
          description="Arbitrage des propositions citoyennes, détection de doublons et traitement des signalements."
          badge={
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border border-[var(--card-border)] bg-[var(--card)] text-[var(--accent-text)] tabular-nums">
              {stats.totalPending} en attente
            </span>
          }
          actions={
            <div className="flex items-center gap-2">
              {activeTab === 'duplicates' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePurgeDuplicates}
                  disabled={isProcessing === 'purge-duplicates'}
                  leftIcon={<Trash2 size={13} />}
                >
                  Purger doublons expirés
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadData()}
                disabled={isLoading}
                leftIcon={<RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />}
              >
                Actualiser
              </Button>
            </div>
          }
        />

        {/* Ruban KPIs (2x2 sur mobile/tablette, 4 colonnes sur desktop) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col justify-between">
            <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
              En attente
            </span>
            <div className="my-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tracking-tight text-[var(--foreground)] tabular-nums">
                {isLoading ? '—' : stats.totalPending}
              </span>
              {!isLoading && (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                    stats.totalPending > 0
                      ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                      : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                  }`}
                >
                  {stats.totalPending > 0 ? 'À arbitrer' : 'À jour'}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-subtle)]">Soumissions actives</p>
          </div>

          <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col justify-between">
            <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
              Signalements
            </span>
            <div className="my-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tracking-tight text-[var(--foreground)] tabular-nums">
                {isLoading ? '—' : stats.totalReportsPending}
              </span>
              {!isLoading && (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                    stats.totalReportsPending > 0
                      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                      : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                  }`}
                >
                  {stats.totalReportsPending > 0 ? 'Action requise' : 'Sain'}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-subtle)]">Alertes communautaires</p>
          </div>

          <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col justify-between">
            <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
              Objectif hebdo
            </span>
            <div className="my-1.5 space-y-1.5">
              <div className="flex items-baseline justify-between font-mono">
                <span className="text-xl font-bold text-[var(--foreground)] tabular-nums">
                  {isLoading ? '—' : stats.approvedThisWeek}
                  <span className="text-xs font-normal text-[var(--text-muted)]">
                    {' '}
                    / {weeklyTarget}
                  </span>
                </span>
                <span className="text-xs font-semibold text-[var(--accent)]">
                  {weeklyProgressPercent}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[var(--input-bg)] border border-[var(--input-border)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] rounded-full transition-all duration-500"
                  style={{ width: `${weeklyProgressPercent}%` }}
                />
              </div>
            </div>
            <p className="text-[11px] text-[var(--text-subtle)]">Intégrations semaine</p>
          </div>

          <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col justify-between">
            <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
              Catalogue enrichi
            </span>
            <div className="my-1.5">
              <span className="text-2xl font-bold font-mono tracking-tight text-[var(--foreground)] tabular-nums">
                {isLoading ? '—' : stats.totalApproved}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-subtle)]">Propositions validées</p>
          </div>
        </div>

        {/* Barre d'onglets */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--card-border)] pb-3">
          <div
            role="tablist"
            aria-label="Vues de modération des contributions"
            className="flex items-center gap-1 p-1 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] overflow-x-auto max-w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pending'}
              onClick={() => setActiveTab('pending')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                activeTab === 'pending'
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs border border-[var(--card-border)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              <Clock size={13} />
              <span>Contributions</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)]">
                {contributions.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'duplicates'}
              onClick={() => setActiveTab('duplicates')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                activeTab === 'duplicates'
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs border border-[var(--card-border)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              <Copy size={13} />
              <span>Doublons & Litiges</span>
              {duplicateAlertsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 font-bold">
                  {duplicateAlertsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reports'}
              onClick={() => setActiveTab('reports')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                activeTab === 'reports'
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs border border-[var(--card-border)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              <ShieldAlert size={13} />
              <span>Signalements</span>
              {reports.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 font-bold">
                  {reports.length}
                </span>
              )}
            </button>
          </div>

          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            {activeTab === 'reports'
              ? `${reports.length} signalement(s)`
              : `${filteredContributions.length} proposition(s) affichée(s)`}
          </span>
        </div>

        {errorMessage ? (
          <div className="p-8 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-3">
            <AlertTriangle size={28} className="mx-auto text-red-500" />
            <div>
              <p className="text-sm font-semibold text-[var(--foreground)]">
                Erreur de chargement
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">{errorMessage}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadData()}>
              Réessayer
            </Button>
          </div>
        ) : (
          <>
            {(activeTab === 'pending' || activeTab === 'duplicates') && (
              <div className="space-y-4">
                {/* Barre de filtres et recherche */}
                <div className="p-3 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-2.5">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                    <div className="relative flex-1">
                      <label htmlFor="search-contributions" className="sr-only">
                        Filtrer par titre, extrait ou auteur
                      </label>
                      <Search
                        size={13}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
                      />
                      <input
                        id="search-contributions"
                        name="searchContributions"
                        type="search"
                        aria-label="Filtrer par titre, extrait ou auteur..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filtrer par titre, extrait ou auteur..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)]"
                      />
                    </div>

                    <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
                      {['ALL', 'KABARY', 'PROVERBE', 'CITATION', 'CONTE'].map((cat) => {
                        const isSelected = selectedCategory === cat;
                        const label =
                          cat === 'ALL'
                            ? 'Toutes'
                            : CATEGORY_CONFIG[cat as ContributionCategory]?.label || cat;

                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition cursor-pointer whitespace-nowrap border ${
                              isSelected
                                ? 'bg-[var(--accent)] text-white border-[var(--accent)] font-semibold'
                                : 'border-[var(--card-border)] text-[var(--text-muted)] hover:bg-[var(--card-hover)]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--card-border)] text-xs">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10.5px] font-mono text-[var(--text-subtle)] uppercase">
                        Statut :
                      </span>
                      {(
                        [
                          { id: 'ALL', label: 'Tous' },
                          { id: 'PENDING_REVIEW', label: 'En attente' },
                          { id: 'CHANGES_REQUESTED', label: 'Ajustements demandés' },
                        ] as const
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setStatusFilter(st.id)}
                          className={`px-2 py-0.5 rounded text-[10.5px] font-mono transition cursor-pointer border ${
                            statusFilter === st.id
                              ? 'bg-[var(--foreground)] text-[var(--background)] font-medium'
                              : 'border-[var(--card-border)] text-[var(--text-muted)] hover:bg-[var(--card-hover)]'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10.5px] font-mono text-[var(--text-subtle)] uppercase">
                        Modération IA :
                      </span>
                      <button
                        type="button"
                        onClick={() => setModerationFilter('ALL')}
                        className={`px-2 py-0.5 rounded text-[10.5px] font-mono transition cursor-pointer border ${
                          moderationFilter === 'ALL'
                            ? 'bg-[var(--foreground)] text-[var(--background)] font-medium'
                            : 'border-[var(--card-border)] text-[var(--text-muted)] hover:bg-[var(--card-hover)]'
                        }`}
                      >
                        Toutes
                      </button>
                      <button
                        type="button"
                        onClick={() => setModerationFilter('FLAGGED')}
                        className={`px-2 py-0.5 rounded text-[10.5px] font-mono transition cursor-pointer border flex items-center gap-1 ${
                          moderationFilter === 'FLAGGED'
                            ? 'bg-rose-600 text-white font-semibold border-rose-600'
                            : 'border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
                        }`}
                      >
                        <Flag size={10} />
                        <span>Signalées ({moderationAlertsCount})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModerationFilter('CLEAN')}
                        className={`px-2 py-0.5 rounded text-[10.5px] font-mono transition cursor-pointer border ${
                          moderationFilter === 'CLEAN'
                            ? 'bg-emerald-600 text-white font-semibold border-emerald-600'
                            : 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
                        }`}
                      >
                        Saines
                      </button>

                      {hasActiveFilters && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleResetFilters}
                          leftIcon={<RotateCcw size={12} />}
                        >
                          Réinitialiser
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {isLoading ? (
                  <div className="py-16 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
                    <RefreshCw size={14} className="animate-spin text-[var(--accent)]" />
                    <span>Chargement des propositions...</span>
                  </div>
                ) : filteredContributions.length === 0 ? (
                  <div className="py-14 text-center rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--card)] p-6 space-y-2">
                    <CheckCircle2 size={28} className="mx-auto text-emerald-500 opacity-80" />
                    <h3 className="text-sm font-semibold text-[var(--foreground)]">
                      Aucune proposition en attente
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
                      {hasActiveFilters
                        ? 'Aucun résultat ne correspond aux filtres actuels.'
                        : 'Toutes les soumissions de cette section ont été examinées.'}
                    </p>
                    {hasActiveFilters && (
                      <Button variant="outline" size="sm" onClick={handleResetFilters}>
                        Effacer les filtres
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3.5">
                    {filteredContributions.map((item) => {
                      const catConfig =
                        CATEGORY_CONFIG[item.category] || CATEGORY_CONFIG.PROVERBE;
                      const CategoryIcon = catConfig.icon;
                      const isBusy = isProcessing === item.id;

                      return (
                        <div
                          key={item.id}
                          className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] transition space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10.5px] font-mono font-medium border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)]">
                                <CategoryIcon size={12} className="text-[var(--accent)]" />
                                <span>{catConfig.label}</span>
                              </span>

                              <span className="text-[11px] text-[var(--text-subtle)] flex items-center gap-1 font-mono">
                                <Calendar size={11} />
                                <span>
                                  {new Date(item.createdAt).toLocaleDateString('fr-FR', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })}
                                </span>
                              </span>
                            </div>

                            <div className="inline-flex items-center gap-2 px-2 py-0.5 rounded-md border border-[var(--card-border)] bg-[var(--input-bg)] text-[11px] font-mono">
                              <span
                                className={
                                  item.score > 0
                                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                    : item.score < 0
                                    ? 'text-rose-600 font-semibold'
                                    : 'text-[var(--text-muted)]'
                                }
                              >
                                {item.score > 0 ? `+${item.score}` : item.score}
                              </span>
                              <span className="text-[var(--text-subtle)] text-[10.5px] flex items-center gap-1">
                                <ThumbsUp size={10} className="text-emerald-500" />
                                <span>{item.upvotesCount}</span>
                                <span className="opacity-40">/</span>
                                <ThumbsDown size={10} className="text-rose-500" />
                                <span>{item.downvotesCount}</span>
                              </span>
                            </div>
                          </div>

                          {item.moderationFlagged && (
                            <div className="p-2.5 rounded-lg border border-rose-500/30 bg-rose-500/5 text-xs space-y-1">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-1.5 font-semibold text-rose-600 dark:text-rose-400 text-xs">
                                  <Flag size={13} />
                                  <span>Alerte modération automatique</span>
                                </div>
                                {item.moderationCategories && item.moderationCategories.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {item.moderationCategories.map((cat) => (
                                      <span
                                        key={cat}
                                        className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-medium"
                                      >
                                        {cat}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              {item.moderationReason && (
                                <p className="text-[11px] text-[var(--text-muted)] font-mono pl-4">
                                  {item.moderationReason}
                                </p>
                              )}
                            </div>
                          )}

                          {item.status === 'CHANGES_REQUESTED' && (
                            <div className="p-2.5 rounded-lg border border-amber-500/30 bg-amber-500/5 text-xs space-y-0.5">
                              <div className="flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
                                <FileEdit size={13} />
                                <span>Ajustements en attente de l&apos;auteur</span>
                              </div>
                              {item.adminFeedback && (
                                <p className="text-[11px] italic text-[var(--text-muted)] pl-4">
                                  Consignes : « {item.adminFeedback} »
                                </p>
                              )}
                            </div>
                          )}

                          {item.isDuplicateConfirmed && (
                            <div className="p-2.5 rounded-lg border border-rose-500/30 bg-rose-500/5 text-xs flex items-center gap-2">
                              <AlertTriangle size={14} className="shrink-0 text-rose-600 dark:text-rose-400" />
                              <div>
                                <span className="font-semibold text-rose-600 dark:text-rose-400">
                                  Doublon confirmé — Suppression auto :{' '}
                                </span>
                                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                                  {item.markedForDeletionAt
                                    ? new Date(item.markedForDeletionAt).toLocaleString('fr-FR')
                                    : 'Suspendue par réclamation'}
                                </span>
                              </div>
                            </div>
                          )}

                          {Boolean(
                            item.duplicateScore &&
                              item.duplicateScore >= 0.65 &&
                              !item.isDuplicateConfirmed,
                          ) && (
                            <div className="p-2.5 rounded-lg border border-amber-500/30 bg-amber-500/5 text-xs flex items-center gap-2">
                              <AlertTriangle size={14} className="shrink-0 text-amber-500" />
                              <div>
                                <span className="font-semibold text-amber-600 dark:text-amber-400">
                                  Similarité détectée : {Math.round((item.duplicateScore || 0) * 100)}%{' '}
                                </span>
                                <span className="text-[var(--text-muted)]">
                                  avec {item.duplicateTypeOf || 'catalogue'} «{' '}
                                  {item.duplicateTargetTitle || item.duplicateOfId || ''} »
                                </span>
                              </div>
                            </div>
                          )}

                          {item.disputeStatus === 'PENDING' && (
                            <div className="p-3 rounded-lg border border-purple-500/30 bg-purple-500/5 text-xs space-y-2">
                              <div className="flex items-center gap-2 font-semibold text-purple-600 dark:text-purple-400">
                                <ShieldAlert size={14} />
                                <span>Réclamation du contributeur (Suppression gelée) :</span>
                              </div>
                              <p className="italic bg-[var(--card)] p-2 rounded border border-[var(--card-border)] text-[var(--foreground)]">
                                « {item.disputeMessage} »
                              </p>
                              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => void handleResolveDispute(item, true)}
                                  disabled={isBusy}
                                >
                                  Accepter réclamation (Rétablir)
                                </Button>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  onClick={() => void handleResolveDispute(item, false)}
                                  disabled={isBusy}
                                >
                                  Rejeter (Délai 24h final)
                                </Button>
                              </div>
                            </div>
                          )}

                          <div className="space-y-2 py-0.5">
                            {item.title && (
                              <h3 className="text-sm font-semibold text-[var(--foreground)]">
                                {item.title}
                                {item.titleFr && (
                                  <span className="text-xs font-normal text-[var(--text-muted)] ml-2">
                                    ({item.titleFr})
                                  </span>
                                )}
                              </h3>
                            )}

                            <div className="p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]">
                              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-subtle)] block mb-1">
                                Malagasy (Original)
                              </span>
                              <p className="text-xs text-[var(--foreground)] leading-relaxed whitespace-pre-line font-medium">
                                {item.content}
                              </p>
                            </div>

                            {item.contentFr && (
                              <div className="p-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--card)] text-xs">
                                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-subtle)] block mb-0.5">
                                  Traduction Française
                                </span>
                                <p className="text-[11.5px] text-[var(--text-muted)] italic leading-relaxed whitespace-pre-line">
                                  {item.contentFr}
                                </p>
                              </div>
                            )}

                            {(item.author || item.origin || item.theme) && (
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)] pt-0.5">
                                {item.author && (
                                  <span>
                                    <span className="text-[var(--text-subtle)]">Auteur : </span>
                                    <strong className="text-[var(--foreground)]">{item.author}</strong>
                                  </span>
                                )}
                                {item.origin && (
                                  <span>
                                    <span className="text-[var(--text-subtle)]">Origine : </span>
                                    <span>{item.origin}</span>
                                  </span>
                                )}
                                {item.theme && (
                                  <span>
                                    <span className="text-[var(--text-subtle)]">Thème : </span>
                                    <span>{item.theme}</span>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="pt-2.5 border-t border-[var(--card-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                              <div className="w-5 h-5 rounded-full bg-[var(--input-bg)] border border-[var(--input-border)] flex items-center justify-center text-[var(--text-subtle)]">
                                <User size={11} />
                              </div>
                              <span>
                                Par <strong className="text-[var(--foreground)]">{item.userName || 'Membre'}</strong> &bull;{' '}
                                {new Date(item.createdAt).toLocaleDateString('fr-FR')}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap self-end sm:self-auto">
                              <button
                                type="button"
                                onClick={() => void handleOpenAuditModal(item)}
                                disabled={isBusy}
                                aria-label={`Historique d'audit pour ${item.title || item.id}`}
                                title="Historique des décisions d'audit"
                                className="p-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] text-[var(--text-muted)] hover:text-[var(--foreground)] transition cursor-pointer"
                              >
                                <History size={13} />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteContribution(item)}
                                disabled={isBusy}
                                aria-label={`Supprimer ${item.title || item.id}`}
                                title="Supprimer définitivement"
                                className="p-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--card)] hover:bg-rose-500/10 text-[var(--text-muted)] hover:text-rose-600 hover:border-rose-300 dark:hover:border-rose-900 transition cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>

                              {!item.isDuplicateConfirmed && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => void handleConfirmDuplicate(item)}
                                  disabled={isBusy}
                                  leftIcon={<AlertTriangle size={12} />}
                                >
                                  Doublon (24h)
                                </Button>
                              )}

                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  setActionModal({
                                    isOpen: true,
                                    item,
                                    type: 'REQUEST_CHANGES',
                                    reason: '',
                                  })
                                }
                                disabled={isBusy}
                                leftIcon={<FileEdit size={12} />}
                              >
                                Ajustements
                              </Button>

                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() =>
                                  setActionModal({
                                    isOpen: true,
                                    item,
                                    type: 'REJECT',
                                    reason: '',
                                  })
                                }
                                disabled={isBusy}
                                leftIcon={<XCircle size={12} />}
                              >
                                Rejeter
                              </Button>

                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => void handleApprove(item)}
                                disabled={isBusy}
                                leftIcon={<CheckCircle2 size={12} />}
                              >
                                Valider
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'reports' && (
              <div className="space-y-3.5">
                {isLoading ? (
                  <div className="py-16 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
                    <RefreshCw size={14} className="animate-spin text-[var(--accent)]" />
                    <span>Chargement des signalements...</span>
                  </div>
                ) : reports.length === 0 ? (
                  <div className="py-14 text-center rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--card)] p-6">
                    <CheckCircle2 size={28} className="mx-auto text-emerald-500 mb-2 opacity-80" />
                    <h3 className="text-sm font-semibold text-[var(--foreground)]">
                      Aucun signalement actif
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm mx-auto">
                      Tous les signalements et abus rapportés ont été résolus avec succès.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3">
                    {reports.map((report) => {
                      const isBusy = isProcessing === report.id;

                      return (
                        <div
                          key={report.id}
                          className="p-4 rounded-xl border border-rose-500/30 bg-[var(--card)] space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10.5px] font-mono font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                <ShieldAlert size={12} />
                                <span>MOTIF : {report.reason}</span>
                              </span>

                              <span className="text-[11px] font-mono text-[var(--text-subtle)]">
                                {new Date(report.createdAt).toLocaleDateString('fr-FR', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>

                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => void handleResolveReport(report)}
                              disabled={isBusy}
                              isLoading={isBusy}
                              leftIcon={<CheckCircle2 size={13} />}
                            >
                              Marquer résolu
                            </Button>
                          </div>

                          {report.description && (
                            <div className="p-2.5 rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-xs">
                              <span className="text-[var(--text-subtle)] font-mono text-[10px] uppercase block mb-0.5">
                                Commentaire du signaleur :
                              </span>
                              <p className="text-[var(--foreground)]">{report.description}</p>
                            </div>
                          )}

                          <div className="text-[11px] text-[var(--text-subtle)] font-mono">
                            Signalé par :{' '}
                            <span className="text-[var(--foreground)]">
                              {report.reporterName || report.reportedBy}
                            </span>{' '}
                            &bull; Ref : <code className="text-[10px]">{report.contentId}</code>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Modale de décision administrative */}
        {actionModal?.isOpen && actionModal.item && (
          <Modal
            isOpen={actionModal.isOpen}
            onClose={() => setActionModal(null)}
            title={
              actionModal.type === 'REQUEST_CHANGES'
                ? "Demander des ajustements à l'auteur"
                : 'Rejeter la proposition'
            }
            subtitle={
              actionModal.type === 'REQUEST_CHANGES'
                ? "L'auteur recevra vos consignes afin d'améliorer sa contribution."
                : 'Le motif de rejet sera communiqué au membre par notification.'
            }
            maxWidth="lg"
            footer={
              <div className="flex items-center justify-end gap-2 w-full">
                <Button variant="outline" size="sm" onClick={() => setActionModal(null)}>
                  Annuler
                </Button>
                <Button
                  variant={actionModal.type === 'REQUEST_CHANGES' ? 'primary' : 'danger'}
                  size="sm"
                  isLoading={isProcessing === actionModal.item.id}
                  disabled={!actionModal.reason.trim() || isProcessing === actionModal.item.id}
                  onClick={() => void handleSubmitDecision()}
                >
                  {actionModal.type === 'REQUEST_CHANGES'
                    ? 'Envoyer les consignes'
                    : 'Confirmer le rejet'}
                </Button>
              </div>
            }
          >
            <div className="space-y-3">
              <div className="p-2.5 rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-xs text-[var(--text-muted)] space-y-1">
                <div>
                  Contribution :{' '}
                  <strong className="text-[var(--foreground)]">
                    « {actionModal.item.title || actionModal.item.content.slice(0, 45)} »
                  </strong>
                </div>
                <div>
                  Auteur :{' '}
                  <strong className="text-[var(--foreground)]">
                    {actionModal.item.userName || 'Membre'}
                  </strong>
                </div>
              </div>

              <div>
                <label
                  htmlFor="action-decision-reason"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1"
                >
                  {actionModal.type === 'REQUEST_CHANGES'
                    ? 'Consignes & ajustements attendus *'
                    : 'Motif du rejet (transmis à l’auteur) *'}
                </label>
                <textarea
                  id="action-decision-reason"
                  name="decisionReason"
                  value={actionModal.reason}
                  onChange={(e) =>
                    setActionModal((prev) =>
                      prev ? { ...prev, reason: e.target.value } : null,
                    )
                  }
                  rows={3}
                  placeholder={
                    actionModal.type === 'REQUEST_CHANGES'
                      ? 'Ex: Préciser le dialecte ou affiner la traduction française...'
                      : 'Ex: Contenu non conforme aux règles de la communauté ou doublon...'
                  }
                  className="w-full p-2.5 text-xs rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)] resize-none"
                  required
                />
              </div>
            </div>
          </Modal>
        )}

        {/* Modale d'historique d'audit */}
        {auditModal?.isOpen && auditModal.item && (
          <Modal
            isOpen={auditModal.isOpen}
            onClose={() => setAuditModal(null)}
            title="Historique des décisions & Audit"
            subtitle={`Traçabilité des actions pour « ${auditModal.item.title || auditModal.item.content.slice(0, 35)} »`}
            maxWidth="lg"
            footer={
              <div className="flex justify-end w-full">
                <Button variant="outline" size="sm" onClick={() => setAuditModal(null)}>
                  Fermer
                </Button>
              </div>
            }
          >
            <div className="space-y-3">
              {auditModal.isLoading ? (
                <div className="py-10 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
                  <RefreshCw size={14} className="animate-spin text-[var(--accent)]" />
                  <span>Chargement du journal d&apos;audit...</span>
                </div>
              ) : auditModal.logs.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                  Aucun événement d&apos;audit archivé pour cette contribution.
                </div>
              ) : (
                auditModal.logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--foreground)] text-[11px] font-mono uppercase">
                        {log.action}
                      </span>
                      <span className="text-[10px] text-[var(--text-subtle)] font-mono">
                        {new Date(log.createdAt).toLocaleString('fr-FR')}
                      </span>
                    </div>

                    <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-2">
                      <span>
                        Par :{' '}
                        <strong className="text-[var(--foreground)] font-mono">
                          {log.userRole || 'SYSTEM'}
                        </strong>
                      </span>
                      {log.fromStatus && log.toStatus && (
                        <span>
                          ({log.fromStatus} →{' '}
                          <strong className="text-[var(--foreground)]">{log.toStatus}</strong>)
                        </span>
                      )}
                    </div>

                    {log.reason && (
                      <p className="text-[11px] bg-[var(--card)] p-2 rounded-md border border-[var(--card-border)] italic text-[var(--foreground)] mt-1">
                        « {log.reason} »
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </Modal>
        )}

        {/* Modale de résolution de réclamation */}
        {disputeModal?.isOpen && disputeModal.item && (
          <Modal
            isOpen={disputeModal.isOpen}
            onClose={() => setDisputeModal(null)}
            title={
              disputeModal.approve
                ? 'Accepter la réclamation & Restaurer'
                : 'Rejeter la réclamation'
            }
            subtitle={
              disputeModal.approve
                ? 'La contribution sera rétablie et retirée du statut de doublon.'
                : 'Le compte à rebours final de 24h avant suppression sera réactivé.'
            }
            maxWidth="md"
            footer={
              <div className="flex items-center justify-end gap-2 w-full">
                <Button variant="outline" size="sm" onClick={() => setDisputeModal(null)}>
                  Annuler
                </Button>
                <Button
                  variant={disputeModal.approve ? 'primary' : 'danger'}
                  size="sm"
                  isLoading={isProcessing === disputeModal.item.id}
                  disabled={!disputeModal.note.trim() || isProcessing === disputeModal.item.id}
                  onClick={() => void executeResolveDispute()}
                >
                  {disputeModal.approve ? 'Rétablir la contribution' : 'Confirmer le rejet'}
                </Button>
              </div>
            }
          >
            <div className="space-y-3">
              <div className="p-2.5 rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-xs text-[var(--text-muted)]">
                Contribution :{' '}
                <strong className="text-[var(--foreground)]">
                  « {disputeModal.item.title || disputeModal.item.content.slice(0, 45)} »
                </strong>
              </div>

              <div>
                <label
                  htmlFor="dispute-explanation-note"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1"
                >
                  Note explicative pour l&apos;auteur *
                </label>
                <textarea
                  id="dispute-explanation-note"
                  name="disputeNote"
                  value={disputeModal.note}
                  onChange={(e) =>
                    setDisputeModal((prev) => (prev ? { ...prev, note: e.target.value } : null))
                  }
                  rows={3}
                  className="w-full p-2.5 text-xs rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)] resize-none"
                  required
                />
              </div>
            </div>
          </Modal>
        )}

        {confirmModalState?.isOpen && (
          <ConfirmModal
            isOpen={confirmModalState.isOpen}
            onClose={() => setConfirmModalState(null)}
            onConfirm={confirmModalState.action}
            title={confirmModalState.title}
            description={confirmModalState.description}
            confirmText={confirmModalState.confirmText || 'Confirmer'}
            variant={confirmModalState.variant || 'primary'}
            isLoading={!!isProcessing}
          />
        )}
      </div>
    </AdminShell>
  );
}
