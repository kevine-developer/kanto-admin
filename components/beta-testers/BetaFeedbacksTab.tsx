'use client';

import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { BetaFeedback } from '@/services/beta-testers.service';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Pagination } from '@/components/ui/Pagination';
import {
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_PRIORITY_LABELS,
  FEEDBACK_STATUS_LABELS,
  formatDateTime,
} from './BetaTestersConstants';

interface BetaFeedbacksTabProps {
  feedbacks: BetaFeedback[];
  totalCount: number;
  page: number;
  totalPages: number;
  categoryFilter: string;
  onCategoryFilterChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  priorityFilter: string;
  onPriorityFilterChange: (val: string) => void;
  platformFilter: string;
  onPlatformFilterChange: (val: string) => void;
  onPageChange: (nextPage: number) => void;
  onUpdateFeedback: (
    id: string,
    partial: { status?: string; priority?: string; internalNotes?: string },
  ) => Promise<void>;
  onDeleteFeedback: (id: string) => Promise<void>;
}

export function BetaFeedbacksTab({
  feedbacks,
  totalCount,
  page,
  totalPages,
  categoryFilter,
  onCategoryFilterChange,
  statusFilter,
  onStatusFilterChange,
  priorityFilter,
  onPriorityFilterChange,
  platformFilter,
  onPlatformFilterChange,
  onPageChange,
  onUpdateFeedback,
  onDeleteFeedback,
}: BetaFeedbacksTabProps) {
  const [editingFeedback, setEditingFeedback] = useState<BetaFeedback | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BetaFeedback | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFeedback) return;
    try {
      setIsSaving(true);
      await onUpdateFeedback(editingFeedback.id, {
        status: editingFeedback.status,
        priority: editingFeedback.priority,
        internalNotes: editingFeedback.internalNotes || undefined,
      });
      setEditingFeedback(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await onDeleteFeedback(deleteTarget.id);
      setDeleteTarget(null);
      if (editingFeedback?.id === deleteTarget.id) {
        setEditingFeedback(null);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filtres complets */}
      <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
        <div>
          <label
            htmlFor="fb-filter-category"
            className="block text-[11px] text-[var(--text-muted)] mb-1"
          >
            Catégorie
          </label>
          <select
            id="fb-filter-category"
            value={categoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] cursor-pointer"
          >
            <option value="ALL">Toutes</option>
            {Object.entries(FEEDBACK_CATEGORY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="fb-filter-status"
            className="block text-[11px] text-[var(--text-muted)] mb-1"
          >
            Statut
          </label>
          <select
            id="fb-filter-status"
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] cursor-pointer"
          >
            <option value="ALL">Tous</option>
            {Object.entries(FEEDBACK_STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="fb-filter-priority"
            className="block text-[11px] text-[var(--text-muted)] mb-1"
          >
            Priorité
          </label>
          <select
            id="fb-filter-priority"
            value={priorityFilter}
            onChange={(e) => onPriorityFilterChange(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] cursor-pointer"
          >
            <option value="ALL">Toutes</option>
            {Object.entries(FEEDBACK_PRIORITY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="fb-filter-platform"
            className="block text-[11px] text-[var(--text-muted)] mb-1"
          >
            Plateforme
          </label>
          <select
            id="fb-filter-platform"
            value={platformFilter}
            onChange={(e) => onPlatformFilterChange(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] cursor-pointer"
          >
            <option value="ALL">Toutes</option>
            <option value="ANDROID">Android</option>
            <option value="IOS">iOS</option>
          </select>
        </div>
      </div>

      {/* Liste / Tableau */}
      <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
        {feedbacks.length === 0 ? (
          <div className="py-14 px-4 text-center text-xs text-[var(--text-muted)]">
            Aucun retour enregistré pour ces critères.
          </div>
        ) : (
          <>
            {/* Mobile */}
            <div className="divide-y divide-[var(--card-border)] md:hidden">
              {feedbacks.map((fb) => (
                <div key={fb.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)]">
                      {FEEDBACK_CATEGORY_LABELS[fb.category] || fb.category} · {fb.platform}
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {FEEDBACK_PRIORITY_LABELS[fb.priority] || fb.priority}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-[var(--foreground)]">
                    {fb.title || fb.description}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span className="truncate max-w-[180px]">{fb.email}</span>
                    <button
                      type="button"
                      onClick={() => setEditingFeedback(fb)}
                      className="font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                    >
                      Traiter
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
                    <th className="px-4 py-2.5">Catégorie</th>
                    <th className="px-4 py-2.5">Testeur</th>
                    <th className="px-4 py-2.5">Plateforme</th>
                    <th className="px-4 py-2.5">Description</th>
                    <th className="px-4 py-2.5">Priorité</th>
                    <th className="px-4 py-2.5">Statut</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--card-border)]">
                  {feedbacks.map((fb) => (
                    <tr key={fb.id} className="hover:bg-[var(--card-hover)] transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                            fb.category === 'BUG'
                              ? 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20'
                              : 'bg-[var(--input-bg)] text-[var(--foreground)] border-[var(--card-border)]'
                          }`}
                        >
                          {FEEDBACK_CATEGORY_LABELS[fb.category] || fb.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[var(--foreground)] max-w-[180px] truncate">
                        {fb.email}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[11px] text-[var(--text-muted)]">
                        {fb.platform}
                        {fb.appVersion ? ` · v${fb.appVersion}` : ''}
                      </td>
                      <td className="px-4 py-3 max-w-sm">
                        {fb.title && (
                          <div className="font-semibold text-[var(--foreground)] truncate">
                            {fb.title}
                          </div>
                        )}
                        <div className="text-[11px] text-[var(--text-muted)] line-clamp-1">
                          {fb.description}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-semibold ${
                            fb.priority === 'CRITICAL' || fb.priority === 'HIGH'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-[var(--foreground)]'
                          }`}
                        >
                          {FEEDBACK_PRIORITY_LABELS[fb.priority] || fb.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                            fb.status === 'RESOLVED'
                              ? 'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent-border)]'
                              : 'bg-[var(--input-bg)] text-[var(--text-muted)] border-[var(--card-border)]'
                          }`}
                        >
                          {FEEDBACK_STATUS_LABELS[fb.status] || fb.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditingFeedback(fb)}
                          className="text-[11px] font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                        >
                          Traiter
                        </button>
                      </td>
                    </tr>
                  ))}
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
                itemLabel="retours"
              />
            </div>
          </>
        )}
      </div>

      {/* Modale Traitement Retour */}
      <Modal
        isOpen={editingFeedback !== null}
        onClose={() => setEditingFeedback(null)}
        title="Détail du retour utilisateur"
        subtitle={
          editingFeedback
            ? `${editingFeedback.email} · ${formatDateTime(editingFeedback.createdAt)}`
            : undefined
        }
        maxWidth="lg"
      >
        {editingFeedback && (
          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]">
              <div>
                <span className="text-[var(--text-muted)] block">Catégorie</span>
                <span className="font-semibold text-[var(--foreground)]">
                  {FEEDBACK_CATEGORY_LABELS[editingFeedback.category] || editingFeedback.category}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block">Plateforme</span>
                <span className="font-semibold text-[var(--foreground)]">
                  {editingFeedback.platform}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block">Version</span>
                <span className="font-mono font-semibold text-[var(--foreground)]">
                  {editingFeedback.appVersion || '—'}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block">Appareil</span>
                <span className="font-medium text-[var(--foreground)] truncate block">
                  {editingFeedback.deviceInfo || '—'}
                </span>
              </div>
            </div>

            {editingFeedback.title && (
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">Titre</div>
                <div className="text-xs font-semibold text-[var(--foreground)] mt-0.5">
                  {editingFeedback.title}
                </div>
              </div>
            )}

            <div>
              <div className="text-[11px] text-[var(--text-muted)] mb-1">Description</div>
              <div className="p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)] whitespace-pre-wrap leading-relaxed">
                {editingFeedback.description}
              </div>
            </div>

            {editingFeedback.screenshotUrl && (
              <div>
                <a
                  href={editingFeedback.screenshotUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline"
                >
                  <span>Ouvrir la capture jointe</span>
                  <ArrowUpRight size={12} aria-hidden="true" />
                </a>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="fb-edit-status"
                  className="block text-[11px] font-semibold text-[var(--foreground)] mb-1"
                >
                  Statut du ticket
                </label>
                <select
                  id="fb-edit-status"
                  value={editingFeedback.status}
                  onChange={(e) =>
                    setEditingFeedback({ ...editingFeedback, status: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)]"
                >
                  {Object.entries(FEEDBACK_STATUS_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="fb-edit-priority"
                  className="block text-[11px] font-semibold text-[var(--foreground)] mb-1"
                >
                  Priorité
                </label>
                <select
                  id="fb-edit-priority"
                  value={editingFeedback.priority}
                  onChange={(e) =>
                    setEditingFeedback({ ...editingFeedback, priority: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)]"
                >
                  {Object.entries(FEEDBACK_PRIORITY_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="fb-edit-notes"
                className="block text-[11px] font-semibold text-[var(--foreground)] mb-1"
              >
                Notes internes
              </label>
              <textarea
                id="fb-edit-notes"
                rows={2}
                value={editingFeedback.internalNotes || ''}
                onChange={(e) =>
                  setEditingFeedback({ ...editingFeedback, internalNotes: e.target.value })
                }
                placeholder="Suivi technique interne…"
                className="w-full px-3 py-2 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="pt-3 border-t border-[var(--card-border)] flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setDeleteTarget(editingFeedback)}
              >
                Supprimer
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingFeedback(null)}
                >
                  Fermer
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={isSaving}>
                  Enregistrer
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Supprimer ce retour ?"
        description="Ce signalement sera définitivement supprimé de l’historique."
        confirmText="Supprimer"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
