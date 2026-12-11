'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useSession } from '@/lib/auth-client';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { systemService } from '@/services/system.service';
import { DashboardMetrics } from '@/types';
import { RotateCcw } from 'lucide-react';

type PeriodType = 'today' | '7d' | '30d' | 'all';

export default function AdminDashboardPage() {
  const { data: session, isPending: isSessionLoading } = useSession();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [period, setPeriod] = useState<PeriodType>('7d');
  const [isLoading, setIsLoading] = useState(true);

  const role = (session?.user as { role?: string } | undefined)?.role
    ?.toString()
    .trim()
    .toUpperCase();
  const isAdmin = role === 'ADMIN';

  const loadMetrics = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await systemService.getDashboardMetrics(period);
      setMetrics(data);
    } catch (err: unknown) {
      console.error('Erreur chargement des métriques du dashboard :', err);
    } finally {
      setIsLoading(false);
    }
  }, [period]);

  useEffect(() => {
    if (!isSessionLoading && isAdmin) {
      void loadMetrics();
    }
  }, [loadMetrics, isSessionLoading, isAdmin]);

  const hasUrgentActions = (metrics?.moderation.totalUrgent || 0) > 0;

  const periodSuffix =
    period === 'today'
      ? "aujourd'hui"
      : period === '7d'
        ? 'sur 7 jours'
        : period === '30d'
          ? 'sur 30 jours'
          : 'au total';

  return (
    <AdminShell>
      <div className="w-full space-y-5 pb-8">
        {/* En-tête avec sélecteur de période et actions directes */}
        <PageHeader
          title="Vue d'ensemble"
          description="Pilotage du conservatoire Kanto : communauté, modération citoyenne, corpus culturel et services."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-0.5 rounded-lg border border-[var(--card-border)] bg-[var(--card)] text-xs">
                {(
                  [
                    { id: 'today', label: "Aujourd'hui" },
                    { id: '7d', label: '7 jours' },
                    { id: '30d', label: '30 jours' },
                    { id: 'all', label: 'Global' },
                  ] as { id: PeriodType; label: string }[]
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPeriod(p.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      period === p.id
                        ? 'bg-[var(--accent)] text-[#FAF9F6]'
                        : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void loadMetrics()}
                title="Actualiser les métriques"
                aria-label="Actualiser les métriques"
                className="w-8 h-8 rounded-lg border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] text-[var(--text-muted)] hover:text-[var(--foreground)] transition-colors flex items-center justify-center cursor-pointer"
              >
                <RotateCcw size={14} className={isLoading ? 'animate-spin' : ''} />
              </button>
            </div>
          }
        />

        {/* Barre d'actions rapides compacte */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/events?create=true"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[#FAF9F6] transition-colors"
            >
              + Créer un événement
            </Link>
            <Link
              href="/proverbes?import=true"
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] text-[var(--foreground)] transition-colors"
            >
              Importer proverbes (JSON / CSV)
            </Link>
            <Link
              href="/contributions"
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] text-[var(--foreground)] transition-colors"
            >
              File de modération
            </Link>
          </div>
        </div>

        {/* Alerte modération conditionnelle sobre */}
        {hasUrgentActions && (
          <div className="px-4 py-3 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-[var(--foreground)]">
                Actions requises en modération :
              </span>
              <span className="text-[var(--text-muted)]">
                {metrics?.moderation.pendingContributions
                  ? `${metrics.moderation.pendingContributions} contribution(s) en attente`
                  : ''}
                {metrics?.moderation.pendingContributions && metrics?.moderation.pendingReports
                  ? ' · '
                  : ''}
                {metrics?.moderation.pendingReports
                  ? `${metrics.moderation.pendingReports} signalement(s)`
                  : ''}
                {metrics?.moderation.disputedContributions
                  ? ` · ${metrics.moderation.disputedContributions} réclamation(s)`
                  : ''}
              </span>
            </div>
            <Link
              href="/contributions"
              className="shrink-0 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              Traiter la file →
            </Link>
          </div>
        )}

        {/* 1. 4 KPIs principaux en hiérarchie typographique pure (2×2 sur tablette, 4 colonnes sur desktop) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-4">
          <Link
            href="/users"
            className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] transition-colors flex flex-col justify-between"
          >
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Communauté
            </span>
            <div className="my-3">
              <div className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
                {(metrics?.users.total || 0).toLocaleString('fr-FR')}
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                <span className="font-semibold text-[var(--accent)]">
                  +{metrics?.users.newInPeriod || 0}
                </span>{' '}
                {periodSuffix}
              </div>
            </div>
            <div className="pt-3 border-t border-[var(--card-border)] flex items-center justify-between text-[11px] text-[var(--text-subtle)]">
              <span>{metrics?.users.roles.admin || 0} admin(s)</span>
              <span>{metrics?.users.banned || 0} suspendu(s)</span>
            </div>
          </Link>

          <Link
            href="/contributions"
            className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] transition-colors flex flex-col justify-between"
          >
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Modération
            </span>
            <div className="my-3">
              <div className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
                {metrics?.moderation.totalUrgent || 0}
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                Dossiers en attente
              </div>
            </div>
            <div className="pt-3 border-t border-[var(--card-border)] flex items-center justify-between text-[11px] text-[var(--text-subtle)]">
              <span>{metrics?.moderation.pendingContributions || 0} proposition(s)</span>
              <span>{metrics?.moderation.pendingReports || 0} signalement(s)</span>
            </div>
          </Link>

          <Link
            href="/contes"
            className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] transition-colors flex flex-col justify-between"
          >
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Contes &amp; Récits
            </span>
            <div className="my-3">
              <div className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
                {metrics?.content.contes.total || 0}
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                Couverture audio bilingue
              </div>
            </div>
            <div className="pt-3 border-t border-[var(--card-border)] flex items-center justify-between text-[11px] text-[var(--text-subtle)]">
              <span>MG {metrics?.content.contes.audioCoverageMg || 0}%</span>
              <span>FR {metrics?.content.contes.audioCoverageFr || 0}%</span>
            </div>
          </Link>

          <Link
            href="/proverbes"
            className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] transition-colors flex flex-col justify-between"
          >
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Corpus Culturel
            </span>
            <div className="my-3">
              <div className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
                {((metrics?.content.items || 0) + (metrics?.content.citations || 0)).toLocaleString(
                  'fr-FR',
                )}
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                Proverbes, fady &amp; citations
              </div>
            </div>
            <div className="pt-3 border-t border-[var(--card-border)] flex items-center justify-between text-[11px] text-[var(--text-subtle)]">
              <span>{metrics?.content.items || 0} items</span>
              <span>{metrics?.content.kabary || 0} kabary</span>
            </div>
          </Link>
        </div>

        {/* 2. Activité & État système côte à côte dès tablette (md+) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 md:gap-4">
          <div className="md:col-span-2 p-4 sm:p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--foreground)]">
                Activité Jeux &amp; Communauté
              </h2>
              <Link
                href="/true-false"
                className="text-xs font-medium text-[var(--accent)] hover:underline"
              >
                Explorer →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--card-border)] border-y border-[var(--card-border)] py-4">
              <div className="pb-3 sm:pb-0 sm:pr-4">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Quiz UGC créés
                </div>
                <div className="text-xl font-semibold text-[var(--foreground)] mt-1">
                  {metrics?.activity.ugcQuizSets || 0}
                </div>
                <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
                  Decks communautaires
                </div>
              </div>

              <div className="py-3 sm:py-0 sm:px-4">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Membres VIP
                </div>
                <div className="text-xl font-semibold text-[var(--foreground)] mt-1">
                  {metrics?.users.premium || 0}
                </div>
                <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
                  Abonnements actifs
                </div>
              </div>

              <div className="pt-3 sm:pt-0 sm:pl-4">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Modération auto
                </div>
                <div className="text-xl font-semibold text-[var(--foreground)] mt-1">
                  {metrics?.moderation.flaggedContributions || 0}
                </div>
                <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
                  Éléments interceptés
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <Link
                href="/true-false"
                className="font-medium text-[var(--text-muted)] hover:text-[var(--foreground)] transition-colors"
              >
                Vrai ou Faux →
              </Link>
              <Link
                href="/word-puzzle"
                className="font-medium text-[var(--text-muted)] hover:text-[var(--foreground)] transition-colors"
              >
                Remets en ordre →
              </Link>
              <Link
                href="/missing-word"
                className="font-medium text-[var(--text-muted)] hover:text-[var(--foreground)] transition-colors"
              >
                Mot manquant →
              </Link>
            </div>
          </div>

          <div className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col justify-between gap-4">
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              État du système
            </h2>

            <dl className="divide-y divide-[var(--card-border)] text-xs">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">PostgreSQL</dt>
                <dd
                  className={`font-medium ${
                    metrics?.system.databaseHealthy
                      ? 'text-[var(--accent)]'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {metrics?.system.databaseHealthy ? 'Opérationnelle' : 'Déconnectée'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Modules verrouillés</dt>
                <dd className="font-medium text-[var(--foreground)]">
                  {metrics?.system.lockedModules || 0}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Annonces actives</dt>
                <dd className="font-medium text-[var(--foreground)]">
                  {metrics?.system.activeAnnouncements || 0}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Authentification</dt>
                <dd className="font-medium text-[var(--accent)]">Better-Auth actif</dd>
              </div>
            </dl>

            <Link
              href="/locks"
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Gérer les verrous et annonces →
            </Link>
          </div>
        </div>

        {/* 3. Note technique AdMob discrète */}
        <div className="pt-2 border-t border-[var(--card-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <span>
            Monétisation Google AdMob active (filtrage PG · consentement UMP) — Reporting API configurable via service account serveur.
          </span>
          <Link
            href="/cgu"
            className="shrink-0 font-medium text-[var(--foreground)] hover:underline"
          >
            Politique &amp; CGU →
          </Link>
        </div>
      </div>
    </AdminShell>
  );
}
