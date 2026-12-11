'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  Bell,
  RefreshCw,
} from 'lucide-react';
import { fetchApi } from '@/lib/api-client';
import { useSession } from '@/lib/auth-client';

export interface AdminAlertItem {
  id: string;
  type: 'REPORT_PENDING' | 'PENDING_CONTRIBUTION' | 'FLAGGED_CONTENT' | 'DUPLICATE_DISPUTE' | 'SYSTEM_ALERT';
  title: string;
  description: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  category: string;
  createdAt: string | Date;
  resourceId?: string;
  targetRoute: string;
  status: 'open' | 'in_review' | 'resolved';
}

interface AdminAlertsResponse {
  alerts: AdminAlertItem[];
  pendingReportsCount: number;
  pendingContributionsCount: number;
  flaggedContributionsCount: number;
  totalUnresolved: number;
}

export function AdminAlertsBell() {
  const { data: session, isPending: isSessionPending } = useSession();
  const user = session?.user as { role?: string } | undefined;
  const role = user?.role?.toString().trim().toUpperCase();
  const isAdmin = role === 'ADMIN';

  const [isOpen, setIsOpen] = useState(false);
  const [data, setData] = useState<AdminAlertsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasConnectionError, setHasConnectionError] = useState(false);
  const [filter, setFilter] = useState<'all' | 'critical' | 'reports' | 'contributions'>('all');
  const [dismissedLocally, _setDismissedLocally] = useState<Set<string>>(new Set());
  const dropdownRef = useRef<HTMLDivElement>(null);
  const consecutiveFailuresRef = useRef(0);

  const loadAlerts = useCallback(
    async (silent = false) => {
      // Ne pas initier d'appel réseau si la session n'est pas authentifiée comme ADMIN
      if (!isAdmin) return;

      if (!silent) setIsLoading(true);
      try {
        const res = await fetchApi<AdminAlertsResponse>('/admin/notifications/alerts');
        if (res && Array.isArray(res.alerts)) {
          setData(res);
          setHasConnectionError(false);
          consecutiveFailuresRef.current = 0;
        }
      } catch (err: unknown) {
        consecutiveFailuresRef.current += 1;
        setHasConnectionError(true);

        // Ne logger dans la console que si l'administrateur a explicitement cliqué ou rafraîchi (pas en polling silencieux)
        if (!silent) {
          const msg = err instanceof Error ? err.message : String(err);
          console.warn('⚠️ [AdminAlerts] Impossible de joindre le service d’alertes :', msg);
        }
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [isAdmin]
  );

  useEffect(() => {
    if (!isAdmin || isSessionPending) return;

    void loadAlerts(true);
    const interval = setInterval(() => {
      // Pause intelligente : ne pas requêter si l'onglet est masqué ou s'il y a des échecs réseau consécutifs
      if (typeof document !== 'undefined' && document.hidden) return;
      if (consecutiveFailuresRef.current >= 3) return; // Arrêt du spam réseau jusqu'au prochain rafraîchissement manuel
      void loadAlerts(true);
    }, 45_000);

    return () => clearInterval(interval);
  }, [isAdmin, isSessionPending, loadAlerts]);

  // Fermeture du dropdown lors d'un clic extérieur
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const rawAlerts = data?.alerts || [];
  const totalCount = data?.totalUnresolved || 0;
  const criticalCount = data?.flaggedContributionsCount || 0;

  const filteredAlerts = rawAlerts.filter((item) => {
    if (filter === 'critical') return item.priority === 'critical';
    if (filter === 'reports') return item.type === 'REPORT_PENDING';
    if (filter === 'contributions') return item.type === 'PENDING_CONTRIBUTION' || item.type === 'FLAGGED_CONTENT';
    return true;
  });

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'critical':
        return (
          <span className="text-[10px] font-semibold text-red-600 dark:text-red-400 shrink-0">
            Critique
          </span>
        );
      case 'high':
        return (
          <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 shrink-0">
            Urgente
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-medium text-[var(--text-muted)] shrink-0">
            À traiter
          </span>
        );
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bouton Cloche avec compteur discret */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) void loadAlerts(true);
        }}
        title="Centre d'alertes & modération"
        aria-label="Centre d'alertes & modération"
        className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-[var(--card-hover)] text-[var(--text-muted)] hover:text-[var(--foreground)] relative"
      >
        <Bell size={16} />
        {totalCount > 0 && (
          <span
            className={`absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-semibold flex items-center justify-center text-[#FAF9F6] ${
              criticalCount > 0 ? 'bg-[#8B2519]' : 'bg-[var(--accent)]'
            }`}
          >
            {totalCount > 99 ? '99+' : totalCount}
          </span>
        )}
      </button>

      {/* Panneau déroulant sobre */}
      {isOpen && (
        <div
          className="absolute right-0 mt-2 w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--card-border)] bg-[var(--card)] z-50 overflow-hidden flex flex-col"
          style={{ boxShadow: 'var(--shadow-lg)' }}
        >
          {/* En-tête du panneau */}
          <div className="px-4 py-3 border-b border-[var(--card-border)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold tracking-tight text-[var(--foreground)]">
                Alertes &amp; Modération
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                · {totalCount}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void loadAlerts()}
              title="Rafraîchir les alertes"
              aria-label="Rafraîchir les alertes"
              disabled={isLoading}
              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--foreground)] hover:bg-[var(--card-hover)] transition-colors cursor-pointer"
            >
              <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            </button>
          </div>

          {/* Filtres sobre par catégorie */}
          <div className="flex items-center gap-1 px-3 py-2 border-b border-[var(--card-border)] text-[11px] overflow-x-auto">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                filter === 'all'
                  ? 'bg-[var(--card-hover)] text-[var(--foreground)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              Toutes ({totalCount})
            </button>
            {criticalCount > 0 && (
              <button
                type="button"
                onClick={() => setFilter('critical')}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  filter === 'critical'
                    ? 'bg-[var(--card-hover)] text-red-600 dark:text-red-400 font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
                }`}
              >
                Critiques ({criticalCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => setFilter('reports')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                filter === 'reports'
                  ? 'bg-[var(--card-hover)] text-[var(--foreground)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              Signalements ({data?.pendingReportsCount || 0})
            </button>
            <button
              type="button"
              onClick={() => setFilter('contributions')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                filter === 'contributions'
                  ? 'bg-[var(--card-hover)] text-[var(--foreground)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              Propositions ({data?.pendingContributionsCount || 0})
            </button>
          </div>

          {/* Liste des alertes */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-[var(--card-border)]">
            {hasConnectionError && !data ? (
              <div className="py-8 px-4 text-center">
                <p className="text-xs font-semibold text-[var(--foreground)]">
                  Serveur Kanto non joignable
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1 max-w-[260px] mx-auto">
                  Impossible de charger les alertes. Vérifiez que le backend NestJS est démarré.
                </p>
                <button
                  type="button"
                  onClick={() => void loadAlerts(false)}
                  className="mt-3 px-3 py-1.5 text-xs font-medium border border-[var(--card-border)] hover:bg-[var(--card-hover)] rounded-md text-[var(--foreground)] transition cursor-pointer"
                >
                  Réessayer
                </button>
              </div>
            ) : filteredAlerts.length === 0 ? (
              <div className="py-8 px-4 text-center">
                <p className="text-xs font-semibold text-[var(--foreground)]">
                  Aucune alerte en attente
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  Toutes les propositions et signalements sont traités.
                </p>
              </div>
            ) : (
              filteredAlerts.map((alert) => {
                const isDismissed = dismissedLocally.has(alert.id);
                const dateStr = new Date(alert.createdAt).toLocaleDateString('fr-FR', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={alert.id}
                    className={`p-3.5 transition-colors hover:bg-[var(--card-hover)] flex flex-col gap-1.5 ${
                      isDismissed ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--foreground)] truncate">
                        {alert.title}
                      </span>
                      {getPriorityBadge(alert.priority)}
                    </div>

                    <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 leading-relaxed">
                      {alert.description}
                    </p>

                    <div className="flex items-center justify-between pt-1 text-[10.5px] text-[var(--text-subtle)]">
                      <span>{dateStr}</span>
                      <Link
                        href={alert.targetRoute}
                        onClick={() => setIsOpen(false)}
                        className="font-semibold text-[var(--accent)] hover:underline"
                      >
                        Examiner →
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pied du panneau */}
          <div className="px-4 py-2.5 border-t border-[var(--card-border)] text-center">
            <Link
              href="/contributions"
              onClick={() => setIsOpen(false)}
              className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--foreground)] transition-colors"
            >
              Ouvrir la file de modération →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
