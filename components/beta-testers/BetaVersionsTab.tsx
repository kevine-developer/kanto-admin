'use client';

import React, { useState } from 'react';
import type { BetaVersion } from '@/services/beta-testers.service';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { VERSION_STATUS_LABELS, formatShortDate } from './BetaTestersConstants';

interface BetaVersionsTabProps {
  versions: BetaVersion[];
  onCreateVersion: (payload: {
    version: string;
    buildNumber: number;
    platform: 'ANDROID' | 'IOS' | 'ALL';
    title?: string;
    releaseNotes?: string;
    knownIssues?: string;
    downloadUrl?: string;
    status: string;
    notifyTesters: boolean;
  }) => Promise<void>;
  onUpdateVersion: (id: string, payload: Partial<BetaVersion>) => Promise<void>;
  onDeleteVersion: (id: string) => Promise<void>;
  onNotifyVersion: (id: string) => Promise<void>;
}

export function BetaVersionsTab({
  versions,
  onCreateVersion,
  onUpdateVersion,
  onDeleteVersion,
  onNotifyVersion,
}: BetaVersionsTabProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVersion, setEditingVersion] = useState<BetaVersion | null>(null);
  const [version, setVersion] = useState('0.0.32');
  const [buildNumber, setBuildNumber] = useState(48);
  const [platform, setPlatform] = useState<'ANDROID' | 'IOS' | 'ALL'>('ALL');
  const [title, setTitle] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [knownIssues, setKnownIssues] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [notifyTesters, setNotifyTesters] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [notifyTarget, setNotifyTarget] = useState<BetaVersion | null>(null);
  const [isNotifying, setIsNotifying] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BetaVersion | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const openCreate = () => {
    setEditingVersion(null);
    setVersion('0.0.32');
    setBuildNumber(48);
    setPlatform('ALL');
    setTitle('');
    setReleaseNotes('');
    setKnownIssues('');
    setDownloadUrl('');
    setStatus('ACTIVE');
    setNotifyTesters(true);
    setIsModalOpen(true);
  };

  const openEdit = (ver: BetaVersion) => {
    setEditingVersion(ver);
    setVersion(ver.version);
    setBuildNumber(ver.buildNumber);
    setPlatform(ver.platform);
    setTitle(ver.title || '');
    setReleaseNotes(ver.releaseNotes || '');
    setKnownIssues(ver.knownIssues || '');
    setDownloadUrl(ver.downloadUrl || '');
    setStatus(ver.status || 'ACTIVE');
    setNotifyTesters(false);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!version.trim() || !buildNumber) return;
    try {
      setIsSaving(true);
      if (editingVersion) {
        await onUpdateVersion(editingVersion.id, {
          version: version.trim(),
          buildNumber: Number(buildNumber),
          platform,
          title: title.trim() || undefined,
          releaseNotes: releaseNotes.trim() || undefined,
          knownIssues: knownIssues.trim() || undefined,
          downloadUrl: downloadUrl.trim() || undefined,
          status,
        });
      } else {
        await onCreateVersion({
          version: version.trim(),
          buildNumber: Number(buildNumber),
          platform,
          title: title.trim() || undefined,
          releaseNotes: releaseNotes.trim() || undefined,
          knownIssues: knownIssues.trim() || undefined,
          downloadUrl: downloadUrl.trim() || undefined,
          status,
          notifyTesters,
        });
      }
      setIsModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmNotify = async () => {
    if (!notifyTarget) return;
    try {
      setIsNotifying(true);
      await onNotifyVersion(notifyTarget.id);
      setNotifyTarget(null);
    } finally {
      setIsNotifying(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await onDeleteVersion(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-[var(--text-muted)]">
          Suivi des builds déployés sur Google Play et TestFlight, notes de version et notification des testeurs.
        </p>
        <Button variant="primary" size="sm" onClick={openCreate}>
          Enregistrer une version
        </Button>
      </div>

      <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
        {versions.length === 0 ? (
          <div className="py-14 px-4 text-center text-xs text-[var(--text-muted)]">
            Aucune version bêta enregistrée pour le moment.
          </div>
        ) : (
          <>
            {/* Mobile */}
            <div className="divide-y divide-[var(--card-border)] md:hidden">
              {versions.map((ver) => (
                <div key={ver.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-xs text-[var(--foreground)]">
                      v{ver.version} (build {ver.buildNumber})
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)]">
                      {VERSION_STATUS_LABELS[ver.status] || ver.status}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {ver.title || ver.releaseNotes || '—'}
                  </div>
                  <div className="flex items-center justify-between pt-1 text-[11px]">
                    <span className="text-[var(--text-muted)]">
                      {ver.platform} ·{' '}
                      {ver.notifiedAt ? `Notifiée le ${formatShortDate(ver.notifiedAt)}` : 'Non notifiée'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(ver)}
                        className="font-semibold text-[var(--foreground)] cursor-pointer"
                      >
                        Éditer
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifyTarget(ver)}
                        className="font-semibold text-[var(--accent-text)] cursor-pointer"
                      >
                        Notifier
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Tablette / Bureau */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)] font-semibold text-[11px]">
                    <th className="px-4 py-2.5">Version &amp; Build</th>
                    <th className="px-4 py-2.5">Plateforme</th>
                    <th className="px-4 py-2.5">Notes de version</th>
                    <th className="px-4 py-2.5">Statut</th>
                    <th className="px-4 py-2.5">Notification</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--card-border)]">
                  {versions.map((ver) => (
                    <tr key={ver.id} className="hover:bg-[var(--card-hover)] transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-mono font-semibold text-[var(--foreground)]">
                          v{ver.version}
                        </span>{' '}
                        <span className="text-[11px] text-[var(--text-muted)]">
                          (build {ver.buildNumber})
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)]">
                          {ver.platform}
                        </span>
                      </td>
                      <td className="px-4 py-3 max-w-sm">
                        <div className="font-medium text-[var(--foreground)] truncate">
                          {ver.title || 'Sans titre'}
                        </div>
                        {ver.releaseNotes && (
                          <div className="text-[11px] text-[var(--text-muted)] line-clamp-1">
                            {ver.releaseNotes}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                            ver.status === 'ACTIVE'
                              ? 'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent-border)]'
                              : 'bg-[var(--input-bg)] text-[var(--text-muted)] border-[var(--card-border)]'
                          }`}
                        >
                          {VERSION_STATUS_LABELS[ver.status] || ver.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[11px] text-[var(--text-muted)]">
                        {ver.notifiedAt ? formatShortDate(ver.notifiedAt) : 'Non notifiée'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(ver)}
                            className="text-[11px] font-medium text-[var(--foreground)] hover:underline cursor-pointer"
                          >
                            Éditer
                          </button>
                          <button
                            type="button"
                            onClick={() => setNotifyTarget(ver)}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded border border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent-text)] hover:opacity-90 cursor-pointer"
                          >
                            Notifier
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(ver)}
                            className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                          >
                            Supprimer
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingVersion ? `Modifier v${editingVersion.version}` : 'Nouvelle version bêta'}
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Version *"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="0.0.32"
              className="font-mono"
              required
            />
            <Input
              label="Build Number *"
              type="number"
              value={String(buildNumber)}
              onChange={(e) => setBuildNumber(Number(e.target.value))}
              className="font-mono"
              required
            />
            <Select
              label="Statut"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={[
                { label: 'Active', value: 'ACTIVE' },
                { label: 'Brouillon', value: 'DRAFT' },
                { label: 'Archivée', value: 'ARCHIVED' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Plateforme ciblée"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as 'ANDROID' | 'IOS' | 'ALL')}
              options={[
                { label: 'Android & iOS', value: 'ALL' },
                { label: 'Android uniquement', value: 'ANDROID' },
                { label: 'iOS uniquement', value: 'IOS' },
              ]}
            />
            <Input
              label="Lien direct (optionnel)"
              value={downloadUrl}
              onChange={(e) => setDownloadUrl(e.target.value)}
              placeholder="https://..."
              className="font-mono"
            />
          </div>

          <Input
            label="Titre de la release"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="ex: Correctifs audio et fluidité quiz"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Textarea
              label="Notes de version"
              rows={3}
              value={releaseNotes}
              onChange={(e) => setReleaseNotes(e.target.value)}
              placeholder="Nouveautés et correctifs..."
            />
            <Textarea
              label="Problèmes connus (optionnel)"
              rows={3}
              value={knownIssues}
              onChange={(e) => setKnownIssues(e.target.value)}
              placeholder="Limitations connues sur ce build..."
            />
          </div>

          {!editingVersion && (
            <label className="flex items-center gap-2 text-xs text-[var(--foreground)] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={notifyTesters}
                onChange={(e) => setNotifyTesters(e.target.checked)}
                className="rounded accent-[var(--accent)]"
              />
              <span>Notifier immédiatement les testeurs éligibles par e-mail</span>
            </label>
          )}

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
        isOpen={notifyTarget !== null}
        onClose={() => setNotifyTarget(null)}
        onConfirm={handleConfirmNotify}
        title="Notifier les testeurs ?"
        description={
          notifyTarget
            ? `Un e-mail d’annonce de la version v${notifyTarget.version} (${notifyTarget.platform}) sera envoyé aux participants actifs et abonnés.`
            : ''
        }
        confirmText="Envoyer l’annonce"
        variant="primary"
        isLoading={isNotifying}
      />

      <ConfirmModal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Supprimer cette version ?"
        description={
          deleteTarget
            ? `L’entrée v${deleteTarget.version} (build ${deleteTarget.buildNumber}) sera supprimée de l’historique.`
            : ''
        }
        confirmText="Supprimer"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
