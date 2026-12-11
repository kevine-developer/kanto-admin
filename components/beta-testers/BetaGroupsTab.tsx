'use client';

import React, { useState } from 'react';
import type { BetaGroup } from '@/services/beta-testers.service';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

interface BetaGroupsTabProps {
  groups: BetaGroup[];
  onSaveGroup: (
    editingId: string | null,
    payload: {
      name: string;
      description?: string;
      color: string;
      targetPlatforms: string[];
      isDefault: boolean;
    },
  ) => Promise<void>;
  onDeleteGroup: (groupId: string) => Promise<void>;
}

export function BetaGroupsTab({ groups, onSaveGroup, onDeleteGroup }: BetaGroupsTabProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<BetaGroup | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#4A6741');
  const [targetPlatforms, setTargetPlatforms] = useState<string[]>(['ANDROID', 'IOS']);
  const [isDefault, setIsDefault] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<BetaGroup | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const openCreate = () => {
    setEditingGroup(null);
    setName('');
    setDescription('');
    setColor('#4A6741');
    setTargetPlatforms(['ANDROID', 'IOS']);
    setIsDefault(false);
    setIsModalOpen(true);
  };

  const openEdit = (group: BetaGroup) => {
    setEditingGroup(group);
    setName(group.name);
    setDescription(group.description || '');
    setColor(group.color || '#4A6741');
    setTargetPlatforms(
      group.targetPlatforms?.length ? group.targetPlatforms : ['ANDROID', 'IOS'],
    );
    setIsDefault(group.isDefault);
    setIsModalOpen(true);
  };

  const togglePlatform = (plat: 'ANDROID' | 'IOS') => {
    setTargetPlatforms((prev) => {
      if (prev.includes(plat)) {
        const next = prev.filter((p) => p !== plat);
        return next.length > 0 ? next : prev;
      }
      return [...prev, plat];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      setIsSaving(true);
      await onSaveGroup(editingGroup?.id ?? null, {
        name: name.trim(),
        description: description.trim() || undefined,
        color,
        targetPlatforms,
        isDefault,
      });
      setIsModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await onDeleteGroup(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-[var(--text-muted)]">
          Segmentez les testeurs par cohorte (Early Access, VIP, vague 1…) pour organiser les déploiements progressifs.
        </p>
        <Button variant="primary" size="sm" onClick={openCreate}>
          Nouvelle cohorte
        </Button>
      </div>

      {groups.length === 0 ? (
        <div className="py-14 px-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center text-xs text-[var(--text-muted)]">
          Aucune cohorte définie pour le moment.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {groups.map((group) => (
            <div
              key={group.id}
              className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: group.color || '#4A6741' }}
                    />
                    <h3 className="text-sm font-semibold text-[var(--foreground)] truncate">
                      {group.name}
                    </h3>
                  </div>
                  {group.isDefault && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--accent-light)] text-[var(--accent-text)] border border-[var(--accent-border)] shrink-0">
                      Par défaut
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-[var(--text-muted)] line-clamp-2">
                  {group.description || 'Aucune description renseignée.'}
                </p>
              </div>

              <div className="pt-3 border-t border-[var(--card-border)] flex items-center justify-between gap-2 text-xs">
                <div className="text-[var(--text-muted)]">
                  <span className="font-mono font-semibold text-[var(--foreground)]">
                    {group._count?.testers ?? 0}
                  </span>{' '}
                  participant(s)
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(group)}
                    className="text-[11px] font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                  >
                    Modifier
                  </button>
                  {!group.isDefault && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(group)}
                      className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      Supprimer
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingGroup ? 'Modifier la cohorte' : 'Nouvelle cohorte'}
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input
            label="Nom du groupe *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Early Access VIP"
            required
          />
          <Textarea
            label="Description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Objectif ou critères de cette cohorte..."
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-medium text-[var(--foreground)] mb-1">
                Plateformes cibles
              </span>
              <div className="flex gap-2">
                {(['ANDROID', 'IOS'] as const).map((plat) => (
                  <button
                    key={plat}
                    type="button"
                    aria-pressed={targetPlatforms.includes(plat)}
                    onClick={() => togglePlatform(plat)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer ${
                      targetPlatforms.includes(plat)
                        ? 'border-[var(--accent)] bg-[var(--accent-light)] text-[var(--accent-text)]'
                        : 'border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)]'
                    }`}
                  >
                    {plat === 'ANDROID' ? 'Android' : 'iOS'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label
                htmlFor="group-color-picker"
                className="block text-xs font-medium text-[var(--foreground)] mb-1"
              >
                Couleur repère
              </label>
              <input
                id="group-color-picker"
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-12 h-8 p-0.5 rounded border border-[var(--card-border)] bg-[var(--input-bg)] cursor-pointer"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[var(--foreground)] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded accent-[var(--accent)]"
            />
            <span>Groupe par défaut pour les nouveaux inscrits</span>
          </label>

          <div className="pt-3 border-t border-[var(--card-border)] flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsModalOpen(false)}
            >
              Annuler
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isSaving}>
              Enregistrer
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Supprimer cette cohorte ?"
        description={
          deleteTarget
            ? `Les participants de « ${deleteTarget.name} » seront réaffectés automatiquement à la cohorte par défaut.`
            : ''
        }
        confirmText="Supprimer"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
