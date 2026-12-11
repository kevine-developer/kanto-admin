'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Loader2, Search } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/lib/hooks/useToast';
import { systemService } from '@/services/system.service';
import type { AdminAuditLog } from '@/types';

type ActionSeverity = 'critical' | 'accent' | 'neutral';

interface ActionMeta {
  label: string;
  severity: ActionSeverity;
}

const ACTION_CATALOG: Record<string, ActionMeta> = {
  // Comptes utilisateurs & VIP
  USER_BANNED: { label: 'Suspension de compte', severity: 'critical' },
  USER_UNBANNED: { label: 'Réactivation de compte', severity: 'accent' },
  USER_ROLE_CHANGED: { label: 'Changement de rôle', severity: 'accent' },
  USER_DELETED: { label: 'Suppression de compte', severity: 'critical' },
  USER_PASSWORD_RESET_TRIGGERED: { label: 'Réinitialisation mot de passe', severity: 'neutral' },
  USER_TIER_CHANGED: { label: 'Modification abonnement', severity: 'accent' },
  USER_TIER_EXTENDED: { label: 'Prolongation VIP', severity: 'accent' },
  USER_TIER_EXPIRED: { label: 'Expiration VIP', severity: 'neutral' },

  // Programme Bêta & RGPD
  BETA_TESTER_VIEW_DETAIL: { label: 'Consultation fiche bêta', severity: 'neutral' },
  BETA_TESTER_REVEAL_EMAIL: { label: 'Démasquage e-mail bêta', severity: 'accent' },
  BETA_EXPORT_CSV: { label: 'Export CSV bêta', severity: 'accent' },
  BETA_EXPORT_EMAILS: { label: 'Export e-mails bêta', severity: 'accent' },
  BETA_TESTER_DELETED: { label: 'Suppression testeur bêta', severity: 'critical' },

  // Événements & Billetterie
  EVENT_CREATED: { label: 'Création événement', severity: 'accent' },
  EVENT_UPDATED: { label: 'Modification événement', severity: 'neutral' },
  EVENT_STATUS_CHANGED: { label: 'Changement statut événement', severity: 'neutral' },
  EVENT_REWARD_ADDED: { label: 'Ajout récompense événement', severity: 'neutral' },
  EVENT_REWARDS_DISTRIBUTED: { label: 'Distribution récompenses', severity: 'accent' },
  EVENT_ARCHIVED: { label: 'Archivage événement', severity: 'neutral' },
  EVENT_DELETED: { label: 'Suppression événement', severity: 'critical' },
  EVENT_PARTICIPANT_CANCELLED: { label: 'Annulation inscription', severity: 'neutral' },
  TICKET_CANCELLED: { label: 'Annulation billet', severity: 'neutral' },
  TICKET_REVOKED: { label: 'Révocation billet', severity: 'critical' },

  // Partenaires & Modération
  PARTNER_STATUS_MODERATED: { label: 'Modération partenaire', severity: 'accent' },
  PARTNER_EVENT_MODERATED: { label: 'Modération événement partenaire', severity: 'accent' },
  MARKETING_REQUEST_MODERATED: { label: 'Modération campagne marketing', severity: 'accent' },

  // Système & Studio IA
  SETTINGS_UPDATED: { label: 'Mise à jour configuration', severity: 'neutral' },
  AI_KNOWLEDGE_CREATED: { label: 'Ajout savoir IA', severity: 'neutral' },
  AI_KNOWLEDGE_UPDATED: { label: 'Modification savoir IA', severity: 'neutral' },
  AI_KNOWLEDGE_DELETED: { label: 'Suppression savoir IA', severity: 'critical' },
  AI_FEATURE_REGISTRY_UPDATED: { label: 'Mise à jour registre IA', severity: 'neutral' },
  AI_DRAFT_CREATED: { label: 'Création brouillon IA', severity: 'neutral' },
};

const ACTION_OPTIONS = [
  { value: 'ALL', label: 'Toutes les actions' },
  ...Object.entries(ACTION_CATALOG).map(([value, meta]) => ({
    value,
    label: meta.label,
  })),
];

const TARGET_TYPE_LABELS: Record<string, string> = {
  USER: 'Utilisateur',
  BETA_TESTER: 'Bêta-testeur',
  EVENT: 'Événement',
  EVENT_TICKET: 'Billet événement',
  PARTNER: 'Partenaire',
  MARKETING_REQUEST: 'Demande marketing',
  SYSTEM: 'Système',
  AI_KNOWLEDGE_DOC: 'Base savoir IA',
  AI_FEATURE: 'Fonctionnalité IA',
  AI_MARKETING_DRAFT: 'Brouillon IA',
};

const TARGET_TYPE_OPTIONS = [
  { value: 'ALL', label: 'Toutes les ressources' },
  ...Object.entries(TARGET_TYPE_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

function getActionMeta(action: string): ActionMeta {
  return ACTION_CATALOG[action] ?? { label: action, severity: 'neutral' };
}

function getSeverityClasses(severity: ActionSeverity): string {
  if (severity === 'critical') {
    return 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25';
  }
  if (severity === 'accent') {
    return 'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--input-bg)] text-[var(--foreground)] border-[var(--card-border)]';
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AuditLogsPage() {
  const { toast } = useToast();

  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedAction, setSelectedAction] = useState('ALL');
  const [selectedTargetType, setSelectedTargetType] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 25,
    totalPages: 1,
  });

  const [selectedLog, setSelectedLog] = useState<AdminAuditLog | null>(null);

  useEffect(() => {
    if (searchQuery === searchDebounced) return;
    const timer = setTimeout(() => {
      setSearchDebounced(searchQuery);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, searchDebounced]);

  const loadLogs = useCallback(
    async (targetPage = page) => {
      try {
        setIsLoading(true);
        setLoadError(null);
        const res = await systemService.getAuditLogs({
          page: targetPage,
          limit,
          action: selectedAction !== 'ALL' ? selectedAction : undefined,
          targetType: selectedTargetType !== 'ALL' ? selectedTargetType : undefined,
          search: searchDebounced.trim() || undefined,
        });
        setLogs(res.data || []);
        if (res.meta) {
          setPagination(res.meta);
        } else {
          setPagination({
            total: res.data?.length || 0,
            page: targetPage,
            limit,
            totalPages: 1,
          });
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Impossible de charger les journaux de traçabilité.';
        setLoadError(msg);
        toast.error(msg);
      } finally {
        setIsLoading(false);
      }
    },
    [limit, page, searchDebounced, selectedAction, selectedTargetType, toast],
  );

  useEffect(() => {
    loadLogs(page);
  }, [loadLogs, page]);

  const hasActiveFilters =
    selectedAction !== 'ALL' || selectedTargetType !== 'ALL' || searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setSelectedAction('ALL');
    setSelectedTargetType('ALL');
    setSearchQuery('');
    setSearchDebounced('');
    setPage(1);
  };

  const handleExportCurrentCsv = () => {
    if (logs.length === 0) return;
    const headers = [
      'Date',
      'Action',
      'Administrateur',
      'ID Admin',
      'Ressource',
      'Cible',
      'Motif',
      'Adresse IP',
    ];
    const rows = logs.map((log) =>
      [
        log.createdAt,
        getActionMeta(log.action).label,
        log.userName || 'Admin',
        log.userId,
        TARGET_TYPE_LABELS[log.targetType] || log.targetType,
        log.targetLabel || log.targetId,
        log.reason || '',
        log.ipAddress || '',
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
    const csvContent = [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kanto_audit_logs_p${pagination.page}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`${logs.length} entrée(s) exportée(s) en CSV.`);
  };

  return (
    <AdminShell>
      <div className="w-full space-y-5 pb-10">
        <PageHeader
          title="Journal d'Audit & Traçabilité"
          description="Registre immuable des actions d’administration, accès sensibles aux données et modérations."
          badge={
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border border-[var(--card-border)] bg-[var(--card)] text-[var(--accent-text)]">
              {pagination.total} événement{pagination.total > 1 ? 's' : ''}
            </span>
          }
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCurrentCsv}
                disabled={isLoading || logs.length === 0}
              >
                Exporter CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadLogs(page)}
                disabled={isLoading}
              >
                Actualiser
              </Button>
            </div>
          }
        />

        {/* Barre de recherche & filtres */}
        <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_210px_240px_auto] gap-3 items-center">
          <div className="relative">
            <Search
              size={14}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
            />
            <input
              type="search"
              aria-label="Rechercher dans le journal d’audit"
              placeholder="Admin, ID cible, motif, adresse IP…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-xs text-[var(--foreground)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <select
            aria-label="Filtrer par ressource"
            value={selectedTargetType}
            onChange={(e) => {
              setSelectedTargetType(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
          >
            {TARGET_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrer par type d’action"
            value={selectedAction}
            onChange={(e) => {
              setSelectedAction(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
          >
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <Button variant="outline" size="sm" onClick={handleResetFilters}>
              Réinitialiser
            </Button>
          )}
        </div>

        {/* Liste / Tableau */}
        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
          {isLoading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
              <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
              <span>Chargement du journal d’audit…</span>
            </div>
          ) : loadError && logs.length === 0 ? (
            <div className="py-14 px-4 text-center space-y-2">
              <p className="text-xs text-red-600 dark:text-red-400">{loadError}</p>
              <Button variant="outline" size="sm" onClick={() => loadLogs(page)}>
                Réessayer
              </Button>
            </div>
          ) : logs.length === 0 ? (
            <div className="py-16 px-4 text-center text-xs text-[var(--text-muted)]">
              Aucune action enregistrée pour ces critères.
            </div>
          ) : (
            <>
              {/* Vue mobile (< md) */}
              <div className="divide-y divide-[var(--card-border)] md:hidden">
                {logs.map((log) => {
                  const meta = getActionMeta(log.action);
                  return (
                    <div key={log.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getSeverityClasses(
                            meta.severity,
                          )}`}
                        >
                          {meta.label}
                        </span>
                        <span className="text-[11px] font-mono text-[var(--text-muted)]">
                          {formatDateTime(log.createdAt)}
                        </span>
                      </div>

                      <div className="text-xs font-medium text-[var(--foreground)]">
                        {log.userName || 'Admin'} →{' '}
                        <span className="font-mono">
                          {log.targetLabel || log.targetId}
                        </span>
                      </div>

                      {log.reason && (
                        <p className="text-[11px] text-[var(--text-muted)] line-clamp-2">
                          {log.reason}
                        </p>
                      )}

                      <div className="flex items-center justify-between text-[11px] pt-1">
                        <span className="font-mono text-[var(--text-subtle)]">
                          {TARGET_TYPE_LABELS[log.targetType] || log.targetType}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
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
                      <th className="px-4 py-2.5">Date &amp; Heure</th>
                      <th className="px-4 py-2.5">Action</th>
                      <th className="px-4 py-2.5">Administrateur</th>
                      <th className="px-4 py-2.5">Ressource &amp; Cible</th>
                      <th className="px-4 py-2.5">Motif</th>
                      <th className="px-4 py-2.5 text-right">Détails</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--card-border)]">
                    {logs.map((log) => {
                      const meta = getActionMeta(log.action);
                      return (
                        <tr
                          key={log.id}
                          className="hover:bg-[var(--card-hover)] transition-colors"
                        >
                          <td className="px-4 py-3 whitespace-nowrap align-top font-mono text-[11px] text-[var(--text-muted)]">
                            {formatDateTime(log.createdAt)}
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap align-top">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${getSeverityClasses(
                                meta.severity,
                              )}`}
                            >
                              {meta.label}
                            </span>
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap align-top">
                            <div className="font-medium text-[var(--foreground)]">
                              {log.userName || 'Administrateur'}
                            </div>
                            <div className="text-[10px] font-mono text-[var(--text-muted)]">
                              {log.userId.slice(0, 12)}
                            </div>
                          </td>

                          <td className="px-4 py-3 align-top max-w-[220px]">
                            <div className="text-[11px] font-semibold text-[var(--accent-text)]">
                              {TARGET_TYPE_LABELS[log.targetType] || log.targetType}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                              {log.targetLabel || log.targetId}
                            </div>
                          </td>

                          <td className="px-4 py-3 align-top max-w-xs">
                            {log.reason ? (
                              <span className="text-xs text-[var(--foreground)] line-clamp-2">
                                {log.reason}
                              </span>
                            ) : (
                              <span className="text-[11px] text-[var(--text-subtle)]">—</span>
                            )}
                          </td>

                          <td className="px-4 py-3 text-right align-top whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedLog(log)}
                              className="px-2 py-1 rounded text-[11px] font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-light)] transition cursor-pointer"
                            >
                              Inspecter
                            </button>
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
                  onPageChange={setPage}
                  isLoading={isLoading}
                  itemLabel="événements"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modale d'inspection d'une entrée d'audit */}
      <Modal
        isOpen={selectedLog !== null}
        onClose={() => setSelectedLog(null)}
        title="Détail de l’entrée d’audit"
        subtitle={selectedLog ? formatDateTime(selectedLog.createdAt) : undefined}
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            {selectedLog?.details && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(JSON.stringify(selectedLog.details, null, 2));
                  toast.success('Métadonnées JSON copiées.');
                }}
              >
                Copier JSON
              </Button>
            )}
            <Button type="button" variant="primary" size="sm" onClick={() => setSelectedLog(null)}>
              Fermer
            </Button>
          </div>
        }
      >
        {selectedLog && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Action
                </div>
                <div className="font-semibold text-[var(--foreground)] mt-0.5">
                  {getActionMeta(selectedLog.action).label}
                </div>
                <div className="text-[10px] font-mono text-[var(--text-muted)]">
                  {selectedLog.action}
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Administrateur &amp; IP
                </div>
                <div className="font-semibold text-[var(--foreground)] mt-0.5">
                  {selectedLog.userName || 'Administrateur'}
                </div>
                <div className="text-[10px] font-mono text-[var(--text-muted)]">
                  ID : {selectedLog.userId}
                  {selectedLog.ipAddress ? ` · IP : ${selectedLog.ipAddress}` : ''}
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Ressource
                </div>
                <div className="font-semibold text-[var(--foreground)] mt-0.5">
                  {TARGET_TYPE_LABELS[selectedLog.targetType] || selectedLog.targetType}
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Cible
                </div>
                <div className="font-mono text-xs text-[var(--foreground)] break-all mt-0.5">
                  {selectedLog.targetLabel || selectedLog.targetId}
                </div>
                {selectedLog.targetLabel && (
                  <div className="text-[10px] font-mono text-[var(--text-muted)]">
                    ID : {selectedLog.targetId}
                  </div>
                )}
              </div>
            </div>

            {selectedLog.reason && (
              <div>
                <div className="text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                  Motif / Justification
                </div>
                <p className="p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)]">
                  {selectedLog.reason}
                </p>
              </div>
            )}

            <div>
              <div className="text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                Détails techniques (JSON)
              </div>
              {selectedLog.details ? (
                <pre className="p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] text-[11px] font-mono text-[var(--foreground)] overflow-x-auto max-h-64">
                  {JSON.stringify(selectedLog.details, null, 2)}
                </pre>
              ) : (
                <p className="text-xs text-[var(--text-subtle)]">
                  Aucune métadonnée technique complémentaire.
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </AdminShell>
  );
}
