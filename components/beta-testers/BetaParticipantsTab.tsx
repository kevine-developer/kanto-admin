'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, Search } from 'lucide-react';
import type { BetaGroup, BetaTester, TesterStatus } from '@/services/beta-testers.service';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Pagination } from '@/components/ui/Pagination';
import {
  CONFIRMATION_STATUS_LABELS,
  PLATFORM_STATUS_LABELS,
  TESTER_STATUS_LABELS,
  formatDateTime,
  formatShortDate,
} from './BetaTestersConstants';

interface BetaParticipantsTabProps {
  testers: BetaTester[];
  groups: BetaGroup[];
  isLoading: boolean;
  page: number;
  totalPages: number;
  totalCount: number;
  search: string;
  onSearchChange: (val: string) => void;
  selectedPlatform: 'ALL' | 'ANDROID' | 'IOS';
  onPlatformChange: (val: 'ALL' | 'ANDROID' | 'IOS') => void;
  selectedStatus: string;
  onStatusChange: (val: string) => void;
  selectedConfirmationStatus: string;
  onConfirmationStatusChange: (val: string) => void;
  selectedGroupId: string;
  onGroupIdChange: (val: string) => void;
  onPageChange: (nextPage: number) => void;
  selectedTesterIds: string[];
  onToggleSelect: (id: string) => void;
  onSelectAll: (checked: boolean) => void;
  onBulkAction: (
    action:
      | 'INVITE_ANDROID'
      | 'INVITE_IOS'
      | 'INVITE_BOTH'
      | 'ASSIGN_GROUP'
      | 'CHANGE_STATUS'
      | 'DELETE',
    targetGroupId?: string,
    targetStatus?: string,
  ) => Promise<void>;
  revealedEmails: Record<string, string>;
  isRevealingEmail: Record<string, boolean>;
  onToggleRevealEmail: (id: string) => Promise<void>;
  onSendAndroidInvite: (tester: BetaTester) => Promise<void>;
  onSendIosInvite: (tester: BetaTester) => Promise<void>;
  onUpdateDetail: (
    testerId: string,
    payload: {
      status?: TesterStatus;
      confirmationStatus?: string;
      notes?: string;
      groupId?: string | null;
    },
  ) => Promise<BetaTester | null>;
  onDeleteTester: (id: string) => Promise<void>;
}

export function BetaParticipantsTab({
  testers,
  groups,
  isLoading,
  page,
  totalPages,
  totalCount,
  search,
  onSearchChange,
  selectedPlatform,
  onPlatformChange,
  selectedStatus,
  onStatusChange,
  selectedConfirmationStatus,
  onConfirmationStatusChange,
  selectedGroupId,
  onGroupIdChange,
  onPageChange,
  selectedTesterIds,
  onToggleSelect,
  onSelectAll,
  onBulkAction,
  revealedEmails,
  isRevealingEmail,
  onToggleRevealEmail,
  onSendAndroidInvite,
  onSendIosInvite,
  onUpdateDetail,
  onDeleteTester,
}: BetaParticipantsTabProps) {
  const [bulkGroupId, setBulkGroupId] = useState<string>('');
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const [detailTester, setDetailTester] = useState<BetaTester | null>(null);
  const [detailNotes, setDetailNotes] = useState('');
  const [detailStatus, setDetailStatus] = useState<TesterStatus>('PENDING');
  const [detailConfirmationStatus, setDetailConfirmationStatus] = useState('INSCRIT');
  const [detailGroupId, setDetailGroupId] = useState('');
  const [isSavingDetail, setIsSavingDetail] = useState(false);
  const [confirmDeleteSingle, setConfirmDeleteSingle] = useState<BetaTester | null>(null);
  const [isDeletingSingle, setIsDeletingSingle] = useState(false);

  const openDetail = (tester: BetaTester) => {
    setDetailTester(tester);
    setDetailNotes(tester.notes || '');
    setDetailStatus(tester.status);
    setDetailConfirmationStatus(tester.confirmationStatus || 'INSCRIT');
    setDetailGroupId(tester.groupId || '');
  };

  const handleSaveDetail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailTester) return;
    try {
      setIsSavingDetail(true);
      const updated = await onUpdateDetail(detailTester.id, {
        status: detailStatus,
        confirmationStatus: detailConfirmationStatus,
        notes: detailNotes,
        groupId: detailGroupId || null,
      });
      if (updated) {
        setDetailTester(updated);
      }
    } finally {
      setIsSavingDetail(false);
    }
  };

  const handleConfirmSingleDelete = async () => {
    if (!confirmDeleteSingle) return;
    try {
      setIsDeletingSingle(true);
      await onDeleteTester(confirmDeleteSingle.id);
      setConfirmDeleteSingle(null);
      if (detailTester?.id === confirmDeleteSingle.id) {
        setDetailTester(null);
      }
    } finally {
      setIsDeletingSingle(false);
    }
  };

  const handleConfirmBulkDelete = async () => {
    try {
      setIsBulkDeleting(true);
      await onBulkAction('DELETE');
      setConfirmBulkDelete(false);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filtres */}
      <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            size={14}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
          />
          <input
            type="search"
            aria-label="Rechercher un participant par e-mail ou nom"
            placeholder="Rechercher par e-mail ou nom..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filtrer par plateforme"
            className="inline-flex items-center p-0.5 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]"
          >
            {(['ALL', 'ANDROID', 'IOS'] as const).map((plat) => (
              <button
                key={plat}
                type="button"
                aria-pressed={selectedPlatform === plat}
                onClick={() => onPlatformChange(plat)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                  selectedPlatform === plat
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
                }`}
              >
                {plat === 'ALL' ? 'Toutes' : plat === 'ANDROID' ? 'Android' : 'iOS'}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrer par statut global"
            value={selectedStatus}
            onChange={(e) => onStatusChange(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
          >
            <option value="ALL">Tous statuts</option>
            <option value="PENDING">En attente</option>
            <option value="APPROVED">Approuvé</option>
            <option value="INVITED">Invité</option>
            <option value="REJECTED">Refusé</option>
          </select>

          <select
            aria-label="Filtrer par progression bêta"
            value={selectedConfirmationStatus}
            onChange={(e) => onConfirmationStatusChange(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
          >
            <option value="ALL">Toutes étapes</option>
            <option value="INSCRIT">1. Inscrit</option>
            <option value="EN_ATTENTE">2. En attente</option>
            <option value="CONFIRME">3. Confirmé</option>
            <option value="VERIFIE">4. Accès vérifié</option>
            <option value="INSTALLE">5. Installé</option>
            <option value="INACTIF">Désinscrit</option>
          </select>

          {groups.length > 0 && (
            <select
              aria-label="Filtrer par cohorte"
              value={selectedGroupId}
              onChange={(e) => onGroupIdChange(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
            >
              <option value="ALL">Toutes cohortes</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Barre d'actions groupées */}
      {selectedTesterIds.length > 0 && (
        <div className="p-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-light)] flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-[var(--accent-text)]">
            {selectedTesterIds.length} participant(s) sélectionné(s)
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => onBulkAction('INVITE_ANDROID')}
            >
              Inviter Android
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onBulkAction('INVITE_IOS')}
            >
              Inviter iOS
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onBulkAction('INVITE_BOTH')}
            >
              Inviter les deux
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onBulkAction('CHANGE_STATUS', undefined, 'APPROVED')}
            >
              Approuver
            </Button>

            {groups.length > 0 && (
              <div className="flex items-center gap-1">
                <select
                  aria-label="Cohorte cible pour affectation groupée"
                  value={bulkGroupId}
                  onChange={(e) => setBulkGroupId(e.target.value)}
                  className="px-2 py-1 text-xs rounded-md border border-[var(--card-border)] bg-[var(--card)] text-[var(--foreground)]"
                >
                  <option value="">Cohorte…</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!bulkGroupId}
                  onClick={() => {
                    if (bulkGroupId) {
                      onBulkAction('ASSIGN_GROUP', bulkGroupId);
                      setBulkGroupId('');
                    }
                  }}
                >
                  Affecter
                </Button>
              </div>
            )}

            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmBulkDelete(true)}
            >
              Supprimer
            </Button>
          </div>
        </div>
      )}

      {/* Liste / Tableau responsive */}
      <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
        {isLoading ? (
          <div className="py-14 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
            <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
            <span>Chargement des participants…</span>
          </div>
        ) : testers.length === 0 ? (
          <div className="py-14 px-4 text-center text-xs text-[var(--text-muted)]">
            Aucun testeur trouvé avec ces critères.
          </div>
        ) : (
          <>
            {/* Vue cartes mobile (< md) */}
            <div className="divide-y divide-[var(--card-border)] md:hidden">
              {testers.map((tester) => {
                const hasAndroid = tester.platforms.includes('ANDROID');
                const hasIos = tester.platforms.includes('IOS');
                return (
                  <div key={tester.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <label className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedTesterIds.includes(tester.id)}
                          onChange={() => onToggleSelect(tester.id)}
                          className="rounded accent-[var(--accent)]"
                        />
                        <span className="font-mono text-xs font-semibold text-[var(--foreground)] truncate">
                          {revealedEmails[tester.id] || tester.maskedEmail || tester.email}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => onToggleRevealEmail(tester.id)}
                        disabled={isRevealingEmail[tester.id]}
                        aria-label={
                          revealedEmails[tester.id]
                            ? 'Masquer l’adresse e-mail'
                            : 'Révéler l’adresse e-mail'
                        }
                        className="p-1 text-[var(--text-muted)] hover:text-[var(--foreground)] cursor-pointer"
                      >
                        {isRevealingEmail[tester.id] ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : revealedEmails[tester.id] ? (
                          <EyeOff size={13} />
                        ) : (
                          <Eye size={13} />
                        )}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {hasAndroid && (
                        <span className="px-2 py-0.5 rounded border border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent-text)] font-medium">
                          Android ({PLATFORM_STATUS_LABELS[tester.androidStatus] || tester.androidStatus})
                        </span>
                      )}
                      {hasIos && (
                        <span className="px-2 py-0.5 rounded border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)] font-medium">
                          iOS ({PLATFORM_STATUS_LABELS[tester.iosStatus] || tester.iosStatus})
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)]">
                        {CONFIRMATION_STATUS_LABELS[tester.confirmationStatus || 'INSCRIT'] ||
                          tester.confirmationStatus}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {formatShortDate(tester.createdAt)}
                      </span>
                      <div className="flex items-center gap-2">
                        {hasAndroid && (
                          <button
                            type="button"
                            onClick={() => onSendAndroidInvite(tester)}
                            className="text-[11px] font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                          >
                            Inviter Play
                          </button>
                        )}
                        {hasIos && (
                          <button
                            type="button"
                            onClick={() => onSendIosInvite(tester)}
                            className="text-[11px] font-semibold text-[var(--foreground)] hover:underline cursor-pointer"
                          >
                            Inviter iOS
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openDetail(tester)}
                          className="text-[11px] font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                        >
                          Fiche
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tableau tablette & bureau (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)] font-semibold text-[11px]">
                    <th className="px-3 py-2.5 w-8">
                      <input
                        type="checkbox"
                        aria-label="Sélectionner tous les participants"
                        checked={
                          selectedTesterIds.length === testers.length && testers.length > 0
                        }
                        onChange={(e) => onSelectAll(e.target.checked)}
                        className="rounded accent-[var(--accent)]"
                      />
                    </th>
                    <th className="px-3 py-2.5">Participant</th>
                    <th className="px-3 py-2.5">Plateformes</th>
                    <th className="px-3 py-2.5">Cohorte</th>
                    <th className="px-3 py-2.5">Distribution</th>
                    <th className="px-3 py-2.5">Progression</th>
                    <th className="px-3 py-2.5">Inscrit le</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--card-border)]">
                  {testers.map((tester) => {
                    const hasAndroid = tester.platforms.includes('ANDROID');
                    const hasIos = tester.platforms.includes('IOS');
                    return (
                      <tr
                        key={tester.id}
                        className="hover:bg-[var(--card-hover)] transition-colors"
                      >
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            aria-label={`Sélectionner ${revealedEmails[tester.id] || tester.maskedEmail || tester.email}`}
                            checked={selectedTesterIds.includes(tester.id)}
                            onChange={() => onToggleSelect(tester.id)}
                            className="rounded accent-[var(--accent)]"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-medium text-[var(--foreground)]">
                              {revealedEmails[tester.id] || tester.maskedEmail || tester.email}
                            </span>
                            <button
                              type="button"
                              onClick={() => onToggleRevealEmail(tester.id)}
                              disabled={isRevealingEmail[tester.id]}
                              aria-label={
                                revealedEmails[tester.id]
                                  ? 'Masquer l’adresse e-mail'
                                  : 'Révéler l’adresse e-mail complète'
                              }
                              title={
                                revealedEmails[tester.id]
                                  ? 'Masquer l’adresse e-mail'
                                  : 'Révéler l’adresse e-mail (action journalisée)'
                              }
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--foreground)] rounded transition cursor-pointer"
                            >
                              {isRevealingEmail[tester.id] ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : revealedEmails[tester.id] ? (
                                <EyeOff size={13} />
                              ) : (
                                <Eye size={13} />
                              )}
                            </button>
                          </div>
                          {tester.fullName && (
                            <div className="text-[11px] text-[var(--text-muted)]">
                              {tester.fullName}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1">
                            {hasAndroid && (
                              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded border border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent-text)]">
                                Android
                              </span>
                            )}
                            {hasIos && (
                              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)]">
                                iOS
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          {tester.group ? (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--foreground)]">
                              <span
                                aria-hidden="true"
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: tester.group.color || '#4A6741' }}
                              />
                              {tester.group.name}
                            </span>
                          ) : (
                            <span className="text-[var(--text-subtle)]">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-[11px] text-[var(--text-muted)]">
                          <div className="space-y-0.5">
                            {hasAndroid && (
                              <div>
                                Play :{' '}
                                <span className="font-medium text-[var(--foreground)]">
                                  {PLATFORM_STATUS_LABELS[tester.androidStatus] ||
                                    tester.androidStatus}
                                </span>
                              </div>
                            )}
                            {hasIos && (
                              <div>
                                iOS :{' '}
                                <span className="font-medium text-[var(--foreground)]">
                                  {PLATFORM_STATUS_LABELS[tester.iosStatus] || tester.iosStatus}
                                </span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${
                              tester.confirmationStatus === 'VERIFIE' ||
                              tester.confirmationStatus === 'INSTALLE'
                                ? 'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent-border)]'
                                : 'bg-[var(--input-bg)] text-[var(--text-muted)] border-[var(--card-border)]'
                            }`}
                          >
                            {CONFIRMATION_STATUS_LABELS[tester.confirmationStatus || 'INSCRIT'] ||
                              tester.confirmationStatus ||
                              'Inscrit'}
                          </span>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-[11px] text-[var(--text-muted)]">
                          {formatShortDate(tester.createdAt)}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {hasAndroid && (
                              <button
                                type="button"
                                onClick={() => onSendAndroidInvite(tester)}
                                className="px-2 py-1 text-[11px] font-medium rounded border border-[var(--card-border)] bg-[var(--input-bg)] hover:bg-[var(--card-hover)] text-[var(--foreground)] cursor-pointer"
                              >
                                Invite Play
                              </button>
                            )}
                            {hasIos && (
                              <button
                                type="button"
                                onClick={() => onSendIosInvite(tester)}
                                className="px-2 py-1 text-[11px] font-medium rounded border border-[var(--card-border)] bg-[var(--input-bg)] hover:bg-[var(--card-hover)] text-[var(--foreground)] cursor-pointer"
                              >
                                Invite iOS
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openDetail(tester)}
                              className="px-2 py-1 text-[11px] font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-light)] rounded cursor-pointer"
                            >
                              Fiche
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
                onPageChange={onPageChange}
                isLoading={isLoading}
                itemLabel="participants"
              />
            </div>
          </>
        )}
      </div>

      {/* Modale Fiche Participant */}
      <Modal
        isOpen={detailTester !== null}
        onClose={() => setDetailTester(null)}
        title="Fiche participant"
        subtitle={
          detailTester
            ? revealedEmails[detailTester.id] || detailTester.maskedEmail || detailTester.email
            : undefined
        }
        maxWidth="2xl"
      >
        {detailTester && (
          <form onSubmit={handleSaveDetail} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]">
              <div className="min-w-0">
                <div className="text-[11px] text-[var(--text-muted)]">Adresse e-mail</div>
                <div className="font-mono font-semibold text-[var(--foreground)] truncate">
                  {revealedEmails[detailTester.id] ||
                    detailTester.maskedEmail ||
                    detailTester.email}
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onToggleRevealEmail(detailTester.id)}
                isLoading={Boolean(isRevealingEmail[detailTester.id])}
              >
                {revealedEmails[detailTester.id] ? 'Masquer' : 'Révéler (audité)'}
              </Button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
              <div className="p-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]">
                <span className="text-[var(--text-muted)] block">Nom</span>
                <span className="font-medium text-[var(--foreground)]">
                  {detailTester.fullName || 'Non renseigné'}
                </span>
              </div>
              <div className="p-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]">
                <span className="text-[var(--text-muted)] block">Appareil</span>
                <span className="font-medium text-[var(--foreground)]">
                  {detailTester.deviceModel || 'Non renseigné'}
                </span>
              </div>
              <div className="p-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]">
                <span className="text-[var(--text-muted)] block">Confirmé</span>
                <span className="font-medium text-[var(--foreground)]">
                  {formatDateTime(detailTester.confirmedAt)}
                </span>
              </div>
              <div className="p-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]">
                <span className="text-[var(--text-muted)] block">Installé</span>
                <span className="font-medium text-[var(--foreground)]">
                  {formatDateTime(detailTester.installedAt)}
                </span>
              </div>
            </div>

            {detailTester.unsubscribedAt && (
              <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs">
                Désinscrit le {formatDateTime(detailTester.unsubscribedAt)}
                {detailTester.unsubscribeReason
                  ? ` — Motif : ${detailTester.unsubscribeReason}`
                  : ''}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="detail-tester-status"
                  className="block text-[11px] font-semibold text-[var(--foreground)] mb-1"
                >
                  Statut d’admission
                </label>
                <select
                  id="detail-tester-status"
                  value={detailStatus}
                  onChange={(e) => setDetailStatus(e.target.value as TesterStatus)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)]"
                >
                  {Object.entries(TESTER_STATUS_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="detail-confirmation-status"
                  className="block text-[11px] font-semibold text-[var(--foreground)] mb-1"
                >
                  Progression bêta
                </label>
                <select
                  id="detail-confirmation-status"
                  value={detailConfirmationStatus}
                  onChange={(e) => setDetailConfirmationStatus(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)]"
                >
                  {Object.entries(CONFIRMATION_STATUS_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="detail-tester-group"
                  className="block text-[11px] font-semibold text-[var(--foreground)] mb-1"
                >
                  Cohorte
                </label>
                <select
                  id="detail-tester-group"
                  value={detailGroupId}
                  onChange={(e) => setDetailGroupId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)]"
                >
                  <option value="">Aucune cohorte</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="detail-tester-notes"
                className="block text-[11px] font-semibold text-[var(--foreground)] mb-1"
              >
                Notes internes de suivi
              </label>
              <textarea
                id="detail-tester-notes"
                rows={2}
                value={detailNotes}
                onChange={(e) => setDetailNotes(e.target.value)}
                placeholder="Observations sur le testeur ou son appareil..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--foreground)]">Google Play</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {PLATFORM_STATUS_LABELS[detailTester.androidStatus] ||
                      detailTester.androidStatus}{' '}
                    · {detailTester.androidInviteCount} envoi(s)
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onSendAndroidInvite(detailTester)}
                >
                  Inviter Play
                </Button>
              </div>

              <div className="p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--foreground)]">TestFlight (iOS)</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {PLATFORM_STATUS_LABELS[detailTester.iosStatus] || detailTester.iosStatus} ·{' '}
                    {detailTester.iosInviteCount} envoi(s)
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onSendIosInvite(detailTester)}
                >
                  Inviter iOS
                </Button>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--card-border)] flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setConfirmDeleteSingle(detailTester)}
              >
                Supprimer ce participant
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDetailTester(null)}
                >
                  Fermer
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={isSavingDetail}>
                  Enregistrer la fiche
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        isOpen={confirmBulkDelete}
        onClose={() => setConfirmBulkDelete(false)}
        onConfirm={handleConfirmBulkDelete}
        title="Supprimer les participants sélectionnés ?"
        description={`${selectedTesterIds.length} participant(s) seront retirés définitivement du programme bêta.`}
        confirmText="Supprimer"
        variant="danger"
        isLoading={isBulkDeleting}
      />

      <ConfirmModal
        isOpen={confirmDeleteSingle !== null}
        onClose={() => setConfirmDeleteSingle(null)}
        onConfirm={handleConfirmSingleDelete}
        title="Supprimer ce participant ?"
        description={`Le participant ${
          confirmDeleteSingle?.maskedEmail || confirmDeleteSingle?.email || ''
        } sera supprimé définitivement.`}
        confirmText="Supprimer"
        variant="danger"
        isLoading={isDeletingSingle}
      />
    </div>
  );
}
