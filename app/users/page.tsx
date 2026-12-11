'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  ShieldCheck,
  Ban,
  CheckCircle2,
  Trash2,
  Eye,
  KeyRound,
  Heart,
  FileText,
  Crown,
  Star,
  AlertTriangle,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import { useSession } from '@/lib/auth-client';
import { systemService } from '@/services/system.service';
import { resolveMediaUrl } from '@/lib/utils/media';
import { UserAccount, UserDetails, UserRole, SubscriptionTier } from '@/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { AdminShell } from '@/components/layout/AdminShell';
import { Button, Modal, ConfirmModal, Pagination } from '@/components/ui';
import { useToast } from '@/lib/hooks/useToast';

const ROLE_OPTIONS: { value: UserRole; label: string; description: string }[] = [
  {
    value: 'USER',
    label: 'Membre',
    description: 'Accès standard à l’application et aux contributions personnelles.',
  },
  {
    value: 'CONTRIBUTOR',
    label: 'Contributeur',
    description: 'Peut enrichir le lexique et soumettre des contenus culturels.',
  },
  {
    value: 'MODERATOR',
    label: 'Modérateur',
    description: 'Peut examiner les signalements et modérer les soumissions.',
  },
  {
    value: 'ADMIN',
    label: 'Administrateur',
    description: 'Accès complet à la console et aux paramètres de la plateforme.',
  },
];

const TIER_OPTIONS: {
  value: SubscriptionTier;
  label: string;
  helper: string;
}[] = [
  { value: 'FREE', label: 'Gratuit', helper: 'Accès de base sans privilèges payants' },
  { value: 'PREMIUM', label: 'Premium', helper: 'Accès complet sans publicité' },
  { value: 'VIP', label: 'VIP Offert', helper: 'Accès intégral offert par l’équipe Kanto MG' },
];

const DURATION_PRESETS: { label: string; days: number | null }[] = [
  { label: '1 mois', days: 30 },
  { label: '3 mois', days: 90 },
  { label: '1 an', days: 365 },
  { label: 'Permanent', days: null },
];

const PAGE_LIMIT = 20;

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || '?').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getRoleBadgeProps(role: UserRole): { label: string; className: string } {
  switch (role) {
    case 'ADMIN':
      return {
        label: 'Administrateur',
        className: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
      };
    case 'MODERATOR':
      return {
        label: 'Modérateur',
        className: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
      };
    case 'CONTRIBUTOR':
      return {
        label: 'Contributeur',
        className: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
      };
    default:
      return {
        label: 'Membre',
        className:
          'bg-[var(--input-bg)] text-[var(--text-muted)] border-[var(--card-border)]',
      };
  }
}

function getTierBadgeProps(tier: SubscriptionTier): {
  label: string;
  className: string;
} {
  switch (tier) {
    case 'VIP':
      return {
        label: 'VIP',
        className:
          'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25',
      };
    case 'PREMIUM':
      return {
        label: 'Premium',
        className:
          'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent)]/25',
      };
    default:
      return {
        label: 'Gratuit',
        className:
          'bg-[var(--input-bg)] text-[var(--text-subtle)] border-[var(--card-border)]',
      };
  }
}

function UserAvatar({
  user,
  size = 'md',
}: {
  user: { name?: string | null; email?: string | null; image?: string | null };
  size?: 'md' | 'lg';
}) {
  const [imgError, setImgError] = useState(false);
  const avatarUrl = resolveMediaUrl(user.image);
  const dimClass = size === 'lg' ? 'w-14 h-14 text-base rounded-2xl' : 'w-9 h-9 text-xs rounded-full';

  if (avatarUrl && !imgError) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={user.name || user.email || 'Utilisateur'}
        onError={() => setImgError(true)}
        className={`${dimClass} object-cover border shrink-0`}
        style={{ borderColor: 'var(--card-border)', background: 'var(--input-bg)' }}
      />
    );
  }

  return (
    <div
      className={`${dimClass} flex items-center justify-center font-semibold border shrink-0`}
      style={{
        background: 'var(--accent-light)',
        color: 'var(--accent-text)',
        borderColor: 'var(--card-border)',
      }}
      aria-hidden="true"
    >
      {getInitials(user.name, user.email)}
    </div>
  );
}

export default function UsersPage() {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const { data: sessionData } = useSession();
  const currentUserId = sessionData?.user?.id;

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [tierFilter, setTierFilter] = useState<string>('');

  const [selectedUserDetail, setSelectedUserDetail] = useState<UserDetails | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  const [userToBan, setUserToBan] = useState<UserAccount | null>(null);
  const [banReason, setBanReason] = useState('');
  const [banExpires, setBanExpires] = useState('');

  const [userToEditRole, setUserToEditRole] = useState<UserAccount | null>(null);
  const [newRole, setNewRole] = useState<UserRole>('USER');

  const [userToEditTier, setUserToEditTier] = useState<UserAccount | null>(null);
  const [newTier, setNewTier] = useState<SubscriptionTier>('VIP');
  const [tierDuration, setTierDuration] = useState<number | null>(null);
  const [tierReason, setTierReason] = useState('');

  const [userToDelete, setUserToDelete] = useState<UserAccount | null>(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  useEffect(() => {
    if (search === debouncedSearch) return;
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await systemService.getUsers({
        page,
        limit: PAGE_LIMIT,
        search: debouncedSearch.trim() || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        tier: tierFilter || undefined,
      });
      setUsers(res.data || []);
      setTotal(res.meta?.total ?? 0);
      setTotalPages(res.meta?.totalPages || 1);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Impossible de charger les comptes utilisateurs.';
      setErrorMessage(msg);
      toastRef.current.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [page, debouncedSearch, roleFilter, statusFilter, tierFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const hasActiveFilters = Boolean(
    search.trim() || roleFilter || statusFilter || tierFilter,
  );

  const handleResetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setRoleFilter('');
    setStatusFilter('');
    setTierFilter('');
    setPage(1);
  };

  const handleOpenDetails = async (userId: string) => {
    setIsDetailModalOpen(true);
    setIsLoadingDetails(true);
    setSelectedUserDetail(null);
    try {
      const details = await systemService.getUserDetails(userId);
      setSelectedUserDetail(details);
    } catch (error) {
      toastRef.current.error(
        error instanceof Error ? error.message : 'Erreur lors du chargement du dossier.',
      );
      setIsDetailModalOpen(false);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const handleResetPassword = async (userId: string, email: string) => {
    setIsActionLoading(true);
    try {
      await systemService.resetUserPassword(userId);
      toastRef.current.success(`Lien de réinitialisation envoyé à ${email}.`);
    } catch (error) {
      toastRef.current.error(
        error instanceof Error ? error.message : 'Erreur lors de l’envoi du lien.',
      );
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleBanSubmit = async () => {
    if (!userToBan || !banReason.trim()) return;
    setIsActionLoading(true);
    try {
      await systemService.banUser(userToBan.id, banReason.trim(), banExpires || null);
      toastRef.current.success(`${userToBan.name || userToBan.email} a été suspendu.`);
      setUserToBan(null);
      setBanReason('');
      setBanExpires('');
      await loadUsers();
    } catch (error) {
      toastRef.current.error(
        error instanceof Error ? error.message : 'Erreur lors de la suspension.',
      );
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleUnban = async (user: UserAccount) => {
    setIsActionLoading(true);
    try {
      await systemService.unbanUser(user.id);
      toastRef.current.success(`${user.name || user.email} a été réactivé.`);
      await loadUsers();
    } catch (error) {
      toastRef.current.error(
        error instanceof Error ? error.message : 'Erreur lors de la réactivation.',
      );
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleRoleSubmit = async () => {
    if (!userToEditRole) return;
    setIsActionLoading(true);
    try {
      await systemService.updateUserRole(userToEditRole.id, newRole);
      toastRef.current.success(`Rôle mis à jour vers ${newRole}.`);
      setUserToEditRole(null);
      await loadUsers();
    } catch (error) {
      toastRef.current.error(
        error instanceof Error ? error.message : 'Erreur lors du changement de rôle.',
      );
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleTierSubmit = async () => {
    if (!userToEditTier) return;
    setIsActionLoading(true);
    try {
      const res = await systemService.updateUserTier(
        userToEditTier.id,
        newTier,
        newTier !== 'FREE' && tierDuration ? tierDuration : undefined,
        tierReason.trim() || undefined,
      );
      toastRef.current.success(res.message || `Abonnement mis à jour (${newTier}).`);
      setUserToEditTier(null);
      setTierReason('');
      setTierDuration(null);
      await loadUsers();
    } catch (error) {
      toastRef.current.error(
        error instanceof Error
          ? error.message
          : 'Erreur lors de la mise à jour de l’abonnement.',
      );
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!userToDelete) return;
    setIsActionLoading(true);
    try {
      await systemService.deleteUser(userToDelete.id);
      toastRef.current.success('Compte utilisateur supprimé définitivement.');
      setUserToDelete(null);
      await loadUsers();
    } catch (error) {
      toastRef.current.error(
        error instanceof Error ? error.message : 'Erreur lors de la suppression.',
      );
    } finally {
      setIsActionLoading(false);
    }
  };

  const openBanModal = (user: UserAccount) => {
    setUserToBan(user);
    setBanReason('');
    setBanExpires('');
  };

  const openRoleModal = (user: UserAccount) => {
    setUserToEditRole(user);
    setNewRole(user.role);
  };

  const openTierModal = (user: UserAccount) => {
    setUserToEditTier(user);
    setNewTier(user.tier || 'FREE');
    setTierDuration(null);
    setTierReason('');
  };

  return (
    <AdminShell>
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Gestion des Utilisateurs"
        description="Supervision des comptes membres, attribution des privilèges VIP, rôles et modération."
        badge={
          <span
            className="px-2.5 py-0.5 rounded-full text-xs font-medium border tabular-nums"
            style={{
              background: 'var(--card)',
              borderColor: 'var(--card-border)',
              color: 'var(--text-muted)',
            }}
          >
            {total} {total > 1 ? 'comptes' : 'compte'}
          </span>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadUsers}
            disabled={isLoading}
            leftIcon={<RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />}
          >
            Actualiser
          </Button>
        }
      />

      {/* Barre de recherche et filtres */}
      <div
        className="p-3.5 rounded-xl border grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
        style={{ background: 'var(--card)', borderColor: 'var(--card-border)' }}
      >
        <div className="md:col-span-5 relative">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-subtle)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom, e-mail ou identifiant..."
            aria-label="Rechercher un utilisateur"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border outline-none transition-colors focus:border-[var(--accent)]"
            style={{
              background: 'var(--input-bg)',
              borderColor: 'var(--input-border)',
              color: 'var(--foreground)',
            }}
          />
        </div>

        <div className="md:col-span-7 flex flex-wrap sm:flex-nowrap items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filtrer par rôle"
            className="flex-1 min-w-[130px] px-3 py-2 text-sm rounded-lg border outline-none transition-colors focus:border-[var(--accent)] cursor-pointer"
            style={{
              background: 'var(--input-bg)',
              borderColor: 'var(--input-border)',
              color: 'var(--foreground)',
            }}
          >
            <option value="">Tous les rôles</option>
            <option value="USER">Membre</option>
            <option value="CONTRIBUTOR">Contributeur</option>
            <option value="MODERATOR">Modérateur</option>
            <option value="ADMIN">Administrateur</option>
          </select>

          <select
            value={tierFilter}
            onChange={(e) => {
              setTierFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filtrer par abonnement"
            className="flex-1 min-w-[135px] px-3 py-2 text-sm rounded-lg border outline-none transition-colors focus:border-[var(--accent)] cursor-pointer"
            style={{
              background: 'var(--input-bg)',
              borderColor: 'var(--input-border)',
              color: 'var(--foreground)',
            }}
          >
            <option value="">Tous abonnements</option>
            <option value="FREE">Gratuit</option>
            <option value="PREMIUM">Premium</option>
            <option value="VIP">VIP Offert</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filtrer par statut"
            className="flex-1 min-w-[130px] px-3 py-2 text-sm rounded-lg border outline-none transition-colors focus:border-[var(--accent)] cursor-pointer"
            style={{
              background: 'var(--input-bg)',
              borderColor: 'var(--input-border)',
              color: 'var(--foreground)',
            }}
          >
            <option value="">Tous les statuts</option>
            <option value="active">Actifs</option>
            <option value="banned">Suspendus</option>
          </select>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              leftIcon={<RotateCcw size={13} />}
              title="Réinitialiser les filtres"
            >
              Réinitialiser
            </Button>
          )}
        </div>
      </div>

      {/* Corps principal : chargement / erreur / vide / données */}
      {isLoading ? (
        <div
          className="rounded-xl border divide-y"
          style={{ background: 'var(--card)', borderColor: 'var(--card-border)' }}
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-full animate-pulse"
                  style={{ background: 'var(--input-bg)' }}
                />
                <div className="space-y-1.5">
                  <div
                    className="h-3.5 w-36 rounded animate-pulse"
                    style={{ background: 'var(--input-bg)' }}
                  />
                  <div
                    className="h-3 w-48 rounded animate-pulse"
                    style={{ background: 'var(--input-bg)' }}
                  />
                </div>
              </div>
              <div
                className="h-6 w-20 rounded-full animate-pulse"
                style={{ background: 'var(--input-bg)' }}
              />
            </div>
          ))}
        </div>
      ) : errorMessage ? (
        <div
          className="p-8 rounded-xl border text-center space-y-3"
          style={{ background: 'var(--card)', borderColor: 'var(--card-border)' }}
        >
          <AlertTriangle size={28} className="mx-auto text-red-500" />
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
              Impossible de charger la liste des utilisateurs
            </p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              {errorMessage}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadUsers}>
            Réessayer
          </Button>
        </div>
      ) : users.length === 0 ? (
        <div
          className="p-10 rounded-xl border text-center space-y-3"
          style={{ background: 'var(--card)', borderColor: 'var(--card-border)' }}
        >
          <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
            Aucun utilisateur trouvé
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {hasActiveFilters
              ? 'Aucun compte ne correspond aux filtres sélectionnés.'
              : 'Aucun compte enregistré pour le moment.'}
          </p>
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
            {users.map((user) => {
              const isSelf = currentUserId === user.id;
              const roleBadge = getRoleBadgeProps(user.role);
              const tierBadge = getTierBadgeProps(user.tier);
              const displayName = user.name || 'Sans nom';

              return (
                <div
                  key={user.id}
                  className="p-4 rounded-xl border space-y-3"
                  style={{ background: 'var(--card)', borderColor: 'var(--card-border)' }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar user={user} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="text-sm font-semibold truncate"
                            style={{ color: 'var(--foreground)' }}
                          >
                            {displayName}
                          </span>
                          {isSelf && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--accent-light)] text-[var(--accent-text)]">
                              Vous
                            </span>
                          )}
                        </div>
                        <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                          {user.email}
                        </p>
                      </div>
                    </div>

                    {user.banned ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20 shrink-0">
                        <Ban size={11} />
                        Suspendu
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                        <CheckCircle2 size={11} />
                        Actif
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`px-2 py-0.5 rounded-md border font-medium ${roleBadge.className}`}>
                      {roleBadge.label}
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-medium ${tierBadge.className}`}>
                      {user.tier === 'VIP' && <Crown size={11} />}
                      {user.tier === 'PREMIUM' && <Star size={11} />}
                      {tierBadge.label}
                    </span>
                    <span className="ml-auto tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                      {formatDate(user.createdAt)}
                    </span>
                  </div>

                  <div
                    className="pt-2.5 border-t flex items-center justify-end gap-1.5"
                    style={{ borderColor: 'var(--card-border)' }}
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenDetails(user.id)}
                      aria-label={`Voir la fiche de ${displayName}`}
                      title="Voir la fiche"
                      className="p-2 rounded-lg border transition-colors hover:bg-[var(--card-hover)]"
                      style={{ borderColor: 'var(--card-border)', color: 'var(--text-muted)' }}
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openTierModal(user)}
                      aria-label={`Gérer l'abonnement VIP de ${displayName}`}
                      title="Gérer l'abonnement"
                      className="p-2 rounded-lg border transition-colors hover:bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      style={{ borderColor: 'var(--card-border)' }}
                    >
                      <Crown size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openRoleModal(user)}
                      disabled={isSelf}
                      aria-label={`Modifier le rôle de ${displayName}`}
                      title={isSelf ? 'Modification de votre rôle désactivée' : 'Modifier le rôle'}
                      className="p-2 rounded-lg border transition-colors hover:bg-[var(--card-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
                      style={{ borderColor: 'var(--card-border)', color: 'var(--text-muted)' }}
                    >
                      <ShieldCheck size={15} />
                    </button>
                    {user.banned ? (
                      <button
                        type="button"
                        onClick={() => handleUnban(user)}
                        disabled={isActionLoading}
                        aria-label={`Réactiver ${displayName}`}
                        title="Réactiver le compte"
                        className="p-2 rounded-lg border transition-colors hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        style={{ borderColor: 'var(--card-border)' }}
                      >
                        <CheckCircle2 size={15} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openBanModal(user)}
                        disabled={isSelf}
                        aria-label={`Suspendre ${displayName}`}
                        title={isSelf ? 'Auto-suspension impossible' : 'Suspendre le compte'}
                        className="p-2 rounded-lg border transition-colors hover:bg-amber-500/10 text-amber-600 dark:text-amber-400 disabled:opacity-40 disabled:cursor-not-allowed"
                        style={{ borderColor: 'var(--card-border)' }}
                      >
                        <Ban size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setUserToDelete(user)}
                      disabled={isSelf}
                      aria-label={`Supprimer ${displayName}`}
                      title={isSelf ? 'Suppression de votre compte impossible' : 'Supprimer le compte'}
                      className="p-2 rounded-lg border transition-colors hover:bg-red-500/10 text-red-600 dark:text-red-400 disabled:opacity-40 disabled:cursor-not-allowed"
                      style={{ borderColor: 'var(--card-border)' }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tableau tablette & desktop (md+) */}
          <div
            className="hidden md:block rounded-xl border overflow-hidden"
            style={{ background: 'var(--card)', borderColor: 'var(--card-border)' }}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr
                    className="border-b text-[11px] font-semibold uppercase tracking-wider"
                    style={{
                      borderColor: 'var(--card-border)',
                      color: 'var(--text-subtle)',
                      background: 'var(--input-bg)',
                    }}
                  >
                    <th className="py-3 px-4">Utilisateur</th>
                    <th className="py-3 px-4">Rôle</th>
                    <th className="py-3 px-4">Abonnement</th>
                    <th className="py-3 px-4">Statut</th>
                    <th className="py-3 px-4 hidden lg:table-cell">Activité</th>
                    <th className="py-3 px-4 hidden xl:table-cell">Inscrit le</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--card-border)' }}>
                  {users.map((user) => {
                    const isSelf = currentUserId === user.id;
                    const roleBadge = getRoleBadgeProps(user.role);
                    const tierBadge = getTierBadgeProps(user.tier);
                    const displayName = user.name || 'Sans nom';

                    return (
                      <tr
                        key={user.id}
                        className="transition-colors hover:bg-[var(--card-hover)]"
                        style={{ borderColor: 'var(--card-border)' }}
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <UserAvatar user={user} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className="text-sm font-medium truncate max-w-[180px] lg:max-w-[240px]"
                                  style={{ color: 'var(--foreground)' }}
                                >
                                  {displayName}
                                </span>
                                {user.username && (
                                  <span
                                    className="text-xs font-mono"
                                    style={{ color: 'var(--text-subtle)' }}
                                  >
                                    @{user.username}
                                  </span>
                                )}
                                {isSelf && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--accent-light)] text-[var(--accent-text)]">
                                    Vous
                                  </span>
                                )}
                              </div>
                              <p
                                className="text-xs truncate max-w-[200px] lg:max-w-[260px]"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-xs font-medium ${roleBadge.className}`}
                          >
                            {roleBadge.label}
                          </span>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-0.5">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-medium ${tierBadge.className}`}
                            >
                              {user.tier === 'VIP' && <Crown size={11} />}
                              {user.tier === 'PREMIUM' && <Star size={11} />}
                              {tierBadge.label}
                            </span>
                            {user.tierExpiresAt && user.tier !== 'FREE' && (
                              <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                                Exp. {formatDate(user.tierExpiresAt)}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          {user.banned ? (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20"
                              title={user.banReason || 'Suspendu'}
                            >
                              <Ban size={11} />
                              Suspendu
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                              <CheckCircle2 size={11} />
                              Actif
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 hidden lg:table-cell whitespace-nowrap">
                          <div className="flex items-center gap-3 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                            <span className="inline-flex items-center gap-1" title="Favoris">
                              <Heart size={12} style={{ color: 'var(--text-subtle)' }} />
                              {user._count?.favorites ?? 0}
                            </span>
                            <span className="inline-flex items-center gap-1" title="Quiz créés">
                              <FileText size={12} style={{ color: 'var(--text-subtle)' }} />
                              {user._count?.quizSets ?? 0}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[11px] ${
                                user.emailVerified
                                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                  : 'bg-[var(--input-bg)] text-[var(--text-subtle)]'
                              }`}
                            >
                              {user.emailVerified ? 'Vérifié' : 'Non vérifié'}
                            </span>
                          </div>
                        </td>

                        <td
                          className="py-3 px-4 hidden xl:table-cell text-xs whitespace-nowrap tabular-nums"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {formatDate(user.createdAt)}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(user.id)}
                              aria-label={`Voir la fiche de ${displayName}`}
                              title="Voir la fiche complète"
                              className="p-1.5 rounded-lg transition-colors hover:bg-[var(--input-bg)]"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <Eye size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openTierModal(user)}
                              aria-label={`Gérer l'abonnement VIP de ${displayName}`}
                              title="Gérer l'abonnement / VIP"
                              className="p-1.5 rounded-lg transition-colors hover:bg-amber-500/10 text-amber-600 dark:text-amber-400"
                            >
                              <Crown size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openRoleModal(user)}
                              disabled={isSelf}
                              aria-label={`Modifier le rôle de ${displayName}`}
                              title={
                                isSelf
                                  ? 'Modification de votre propre rôle désactivée'
                                  : 'Modifier le rôle'
                              }
                              className="p-1.5 rounded-lg transition-colors hover:bg-[var(--input-bg)] disabled:opacity-40 disabled:cursor-not-allowed"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <ShieldCheck size={15} />
                            </button>
                            {user.banned ? (
                              <button
                                type="button"
                                onClick={() => handleUnban(user)}
                                disabled={isActionLoading}
                                aria-label={`Réactiver ${displayName}`}
                                title="Réactiver le compte"
                                className="p-1.5 rounded-lg transition-colors hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              >
                                <CheckCircle2 size={15} />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openBanModal(user)}
                                disabled={isSelf}
                                aria-label={`Suspendre ${displayName}`}
                                title={
                                  isSelf ? 'Auto-suspension impossible' : 'Suspendre le compte'
                                }
                                className="p-1.5 rounded-lg transition-colors hover:bg-amber-500/10 text-amber-600 dark:text-amber-400 disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <Ban size={15} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setUserToDelete(user)}
                              disabled={isSelf}
                              aria-label={`Supprimer ${displayName}`}
                              title={
                                isSelf
                                  ? 'Suppression de votre compte impossible'
                                  : 'Supprimer définitivement'
                              }
                              className="p-1.5 rounded-lg transition-colors hover:bg-red-500/10 text-red-600 dark:text-red-400 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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
            itemLabel="comptes"
          />
        </>
      )}

      {/* Modale : Fiche Utilisateur */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title="Fiche Utilisateur"
        maxWidth="3xl"
      >
        {isLoadingDetails ? (
          <div className="py-12 text-center space-y-2">
            <RefreshCw
              size={22}
              className="mx-auto animate-spin"
              style={{ color: 'var(--accent)' }}
            />
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Chargement du dossier complet...
            </p>
          </div>
        ) : selectedUserDetail ? (
          <div className="space-y-5">
            <div
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b"
              style={{ borderColor: 'var(--card-border)' }}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <UserAvatar user={selectedUserDetail.user} size="lg" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3
                      className="text-base font-semibold truncate"
                      style={{ color: 'var(--foreground)' }}
                    >
                      {selectedUserDetail.user.name || 'Sans nom'}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-xs font-medium ${getRoleBadgeProps(selectedUserDetail.user.role).className}`}
                    >
                      {getRoleBadgeProps(selectedUserDetail.user.role).label}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-xs font-medium ${getTierBadgeProps(selectedUserDetail.user.tier).className}`}
                    >
                      {getTierBadgeProps(selectedUserDetail.user.tier).label}
                    </span>
                  </div>
                  <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                    {selectedUserDetail.user.email}
                  </p>
                  <p className="text-[11px] mt-1 font-mono" style={{ color: 'var(--text-subtle)' }}>
                    ID : {selectedUserDetail.user.id} · Inscrit le{' '}
                    {formatDate(selectedUserDetail.user.createdAt)}
                  </p>
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                isLoading={isActionLoading}
                onClick={() =>
                  handleResetPassword(
                    selectedUserDetail.user.id,
                    selectedUserDetail.user.email,
                  )
                }
                leftIcon={<KeyRound size={14} />}
              >
                Réinitialiser MDP
              </Button>
            </div>

            {selectedUserDetail.user.banned && (
              <div className="p-3.5 rounded-xl border border-red-500/25 bg-red-500/10 flex items-start gap-2.5">
                <Ban size={16} className="text-red-500 shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold text-red-700 dark:text-red-400">
                    Compte actuellement suspendu
                  </p>
                  <p className="text-red-700/80 dark:text-red-300/80">
                    Motif : {selectedUserDetail.user.banReason || 'Non précisé'}
                    {selectedUserDetail.user.banExpires
                      ? ` · Expiration le ${formatDate(selectedUserDetail.user.banExpires)}`
                      : ' · Suspension permanente'}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div
                className="p-3 rounded-xl border"
                style={{ background: 'var(--input-bg)', borderColor: 'var(--card-border)' }}
              >
                <p className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-subtle)' }}>
                  Niveau / XP
                </p>
                <p className="text-base font-semibold mt-1 tabular-nums" style={{ color: 'var(--foreground)' }}>
                  Niv. {selectedUserDetail.progress?.level ?? 1}{' '}
                  <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                    ({selectedUserDetail.progress?.totalXp ?? 0} XP)
                  </span>
                </p>
              </div>
              <div
                className="p-3 rounded-xl border"
                style={{ background: 'var(--input-bg)', borderColor: 'var(--card-border)' }}
              >
                <p className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-subtle)' }}>
                  Série active
                </p>
                <p className="text-base font-semibold mt-1 tabular-nums" style={{ color: 'var(--foreground)' }}>
                  {selectedUserDetail.progress?.currentStreak ?? 0} j{' '}
                  <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                    (record {selectedUserDetail.progress?.highestStreak ?? 0})
                  </span>
                </p>
              </div>
              <div
                className="p-3 rounded-xl border"
                style={{ background: 'var(--input-bg)', borderColor: 'var(--card-border)' }}
              >
                <p className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-subtle)' }}>
                  Contributions
                </p>
                <p className="text-base font-semibold mt-1 tabular-nums" style={{ color: 'var(--foreground)' }}>
                  {selectedUserDetail.metrics.contributions.approved} /{' '}
                  {selectedUserDetail.metrics.contributions.total}
                </p>
              </div>
              <div
                className="p-3 rounded-xl border"
                style={{ background: 'var(--input-bg)', borderColor: 'var(--card-border)' }}
              >
                <p className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-subtle)' }}>
                  Quiz créés
                </p>
                <p className="text-base font-semibold mt-1 tabular-nums" style={{ color: 'var(--foreground)' }}>
                  {selectedUserDetail.metrics.counts.quizSets ?? 0}
                </p>
              </div>
            </div>

            {selectedUserDetail.accounts.length > 0 && (
              <div>
                <p
                  className="text-xs font-semibold uppercase tracking-wider mb-2"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  Fournisseurs de connexion
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedUserDetail.accounts.map((acc) => (
                    <span
                      key={acc.id}
                      className="px-2.5 py-1 rounded-lg border text-xs font-medium"
                      style={{
                        background: 'var(--input-bg)',
                        borderColor: 'var(--card-border)',
                        color: 'var(--foreground)',
                      }}
                    >
                      {acc.providerId} · lié le {formatDate(acc.createdAt)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {selectedUserDetail.reportsAgainstUser.length > 0 && (
              <div>
                <p
                  className="text-xs font-semibold uppercase tracking-wider mb-2"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  Signalements reçus ({selectedUserDetail.reportsAgainstUser.length})
                </p>
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {selectedUserDetail.reportsAgainstUser.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-2.5 rounded-lg border text-xs flex items-start justify-between gap-3"
                      style={{
                        background: 'var(--input-bg)',
                        borderColor: 'var(--card-border)',
                      }}
                    >
                      <div>
                        <p className="font-medium" style={{ color: 'var(--foreground)' }}>
                          {rep.reason}
                        </p>
                        {rep.description && (
                          <p className="mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {rep.description}
                          </p>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] shrink-0 ${
                          rep.resolved
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {rep.resolved ? 'Traité' : 'En attente'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      {/* Modale : Modifier le rôle */}
      <Modal
        isOpen={Boolean(userToEditRole)}
        onClose={() => !isActionLoading && setUserToEditRole(null)}
        title="Modifier le rôle"
        subtitle={
          userToEditRole
            ? `Compte : ${userToEditRole.name || userToEditRole.email}`
            : undefined
        }
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button
              variant="outline"
              onClick={() => setUserToEditRole(null)}
              disabled={isActionLoading}
            >
              Annuler
            </Button>
            <Button
              variant="primary"
              isLoading={isActionLoading}
              onClick={handleRoleSubmit}
            >
              Enregistrer le rôle
            </Button>
          </div>
        }
      >
        <div className="space-y-2.5">
          {ROLE_OPTIONS.map((opt) => {
            const active = newRole === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setNewRole(opt.value)}
                aria-pressed={active}
                className="w-full text-left p-3 rounded-xl border transition-colors"
                style={{
                  background: active ? 'var(--accent-light)' : 'var(--input-bg)',
                  borderColor: active ? 'var(--accent)' : 'var(--card-border)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-sm font-semibold"
                    style={{
                      color: active ? 'var(--accent-text)' : 'var(--foreground)',
                    }}
                  >
                    {opt.label}
                  </span>
                  <span
                    className="text-[11px] font-mono"
                    style={{ color: 'var(--text-subtle)' }}
                  >
                    {opt.value}
                  </span>
                </div>
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                  {opt.description}
                </p>
              </button>
            );
          })}
        </div>
      </Modal>

      {/* Modale : Gestion VIP / Abonnement */}
      <Modal
        isOpen={Boolean(userToEditTier)}
        onClose={() => !isActionLoading && setUserToEditTier(null)}
        title="Gestion VIP & Abonnement"
        subtitle={
          userToEditTier
            ? `Compte : ${userToEditTier.name || userToEditTier.email}`
            : undefined
        }
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button
              variant="outline"
              onClick={() => setUserToEditTier(null)}
              disabled={isActionLoading}
            >
              Annuler
            </Button>
            <Button
              variant="primary"
              isLoading={isActionLoading}
              onClick={handleTierSubmit}
            >
              Appliquer l’abonnement
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {TIER_OPTIONS.map((opt) => {
              const active = newTier === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setNewTier(opt.value)}
                  aria-pressed={active}
                  className="p-3 rounded-xl border text-left transition-colors"
                  style={{
                    background: active ? 'var(--accent-light)' : 'var(--input-bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--card-border)',
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    {opt.value === 'VIP' && (
                      <Crown size={14} className="text-amber-500" />
                    )}
                    {opt.value === 'PREMIUM' && (
                      <Star size={14} style={{ color: 'var(--accent)' }} />
                    )}
                    <span
                      className="text-sm font-semibold"
                      style={{
                        color: active ? 'var(--accent-text)' : 'var(--foreground)',
                      }}
                    >
                      {opt.label}
                    </span>
                  </div>
                  <p className="text-[11px] mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {opt.helper}
                  </p>
                </button>
              );
            })}
          </div>

          {newTier !== 'FREE' && (
            <div>
              <label
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                Durée de validité
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DURATION_PRESETS.map((preset) => {
                  const selected = tierDuration === preset.days;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setTierDuration(preset.days)}
                      aria-pressed={selected}
                      className="px-3 py-2 rounded-lg border text-xs font-medium transition-colors"
                      style={{
                        background: selected ? 'var(--accent-light)' : 'var(--input-bg)',
                        borderColor: selected ? 'var(--accent)' : 'var(--card-border)',
                        color: selected ? 'var(--accent-text)' : 'var(--foreground)',
                      }}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="vip-reason-input"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-muted)' }}
            >
              Motif administratif (journalisé dans l’audit)
            </label>
            <input
              id="vip-reason-input"
              type="text"
              value={tierReason}
              onChange={(e) => setTierReason(e.target.value)}
              placeholder="Ex. Lauréat du défi culturel, bêta-testeur actif..."
              className="w-full px-3 py-2 text-sm rounded-lg border outline-none focus:border-[var(--accent)]"
              style={{
                background: 'var(--input-bg)',
                borderColor: 'var(--input-border)',
                color: 'var(--foreground)',
              }}
            />
          </div>
        </div>
      </Modal>

      {/* Modale : Suspendre le compte */}
      <Modal
        isOpen={Boolean(userToBan)}
        onClose={() => !isActionLoading && setUserToBan(null)}
        title="Suspendre le compte"
        subtitle={
          userToBan
            ? `Utilisateur ciblé : ${userToBan.name || userToBan.email}`
            : undefined
        }
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button
              variant="outline"
              onClick={() => setUserToBan(null)}
              disabled={isActionLoading}
            >
              Annuler
            </Button>
            <Button
              variant="danger"
              isLoading={isActionLoading}
              disabled={!banReason.trim()}
              onClick={handleBanSubmit}
            >
              Confirmer la suspension
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="ban-reason-input"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-muted)' }}
            >
              Motif de suspension *
            </label>
            <textarea
              id="ban-reason-input"
              rows={3}
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              placeholder="Précisez la raison (non-respect des règles, spam, comportement abusif...)"
              className="w-full px-3 py-2 text-sm rounded-lg border outline-none focus:border-[var(--accent)]"
              style={{
                background: 'var(--input-bg)',
                borderColor: 'var(--input-border)',
                color: 'var(--foreground)',
              }}
            />
          </div>

          <div>
            <label
              htmlFor="ban-expires-input"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-muted)' }}
            >
              Date de fin (laisser vide pour une suspension permanente)
            </label>
            <input
              id="ban-expires-input"
              type="datetime-local"
              value={banExpires}
              onChange={(e) => setBanExpires(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border outline-none focus:border-[var(--accent)]"
              style={{
                background: 'var(--input-bg)',
                borderColor: 'var(--input-border)',
                color: 'var(--foreground)',
              }}
            />
          </div>
        </div>
      </Modal>

      {/* Modale de confirmation de suppression */}
      <ConfirmModal
        isOpen={Boolean(userToDelete)}
        onClose={() => setUserToDelete(null)}
        onConfirm={handleDeleteConfirm}
        title="Supprimer définitivement ce compte ?"
        description={
          userToDelete
            ? `L’utilisateur ${userToDelete.name || userToDelete.email} ainsi que ses données associées seront définitivement supprimés. Cette action est irréversible.`
            : ''
        }
        confirmText="Supprimer définitivement"
        variant="danger"
        isLoading={isActionLoading}
      />
    </div>
    </AdminShell>
  );
}
