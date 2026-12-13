'use client';

import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Modal } from '@/components/ui';
import { historyService } from '@/services/history.service';
import { useToast } from '@/lib/hooks/useToast';
import type { HistoryTimelineConfig } from '@/types/history';

const STEP_OPTIONS = [
  { value: 5, label: '5 ans' },
  { value: 10, label: '10 ans' },
  { value: 20, label: '20 ans' },
  { value: 25, label: '25 ans' },
  { value: 50, label: '50 ans' },
] as const;

const DEFAULT_CONFIG: HistoryTimelineConfig = {
  presidentsStepYears: 20,
  banknotesStepYears: 20,
  datesStepYears: 20,
  emblemsStepYears: 20,
};

interface TimelineConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: HistoryTimelineConfig;
  onSaved: (nextConfig: HistoryTimelineConfig) => Promise<void> | void;
}

const ROWS: Array<{
  key: keyof HistoryTimelineConfig;
  title: string;
  subtitle: string;
  recommendedStep: number;
}> = [
  {
    key: 'presidentsStepYears',
    title: 'Présidents de Madagascar',
    subtitle: 'Tranches appliquées à la frise des mandats (défaut : 20 ans)',
    recommendedStep: 20,
  },
  {
    key: 'banknotesStepYears',
    title: 'Musée des Billets',
    subtitle: 'Tranches calculées selon l’année d’émission (défaut : 20 ans)',
    recommendedStep: 20,
  },
  {
    key: 'datesStepYears',
    title: 'Grandes Dates Historiques',
    subtitle: 'Tranches de la frise événementielle (défaut : 20 ans)',
    recommendedStep: 20,
  },
  {
    key: 'emblemsStepYears',
    title: 'Emblèmes & Sceaux d’État',
    subtitle: 'Tranches héraldiques par régime (défaut : 20 ans)',
    recommendedStep: 20,
  },
];

export function TimelineConfigModal({
  isOpen,
  onClose,
  config,
  onSaved,
}: TimelineConfigModalProps) {
  const { toast } = useToast();
  const [draft, setDraft] = useState<HistoryTimelineConfig>(config);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraft(config);
    }
  }, [isOpen, config]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const updated = await historyService.updateTimelineConfig(draft);
      toast.success('Intervalles chronologiques enregistrés et appliqués.');
      await onSaved(updated);
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Erreur lors de la sauvegarde'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Gestion des frises chronologiques"
      maxWidth="lg"
    >
      <div className="space-y-4">
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          Définissez le pas en années utilisé pour regrouper automatiquement les contenus sur les
          frises mobiles et les filtres d’administration.
        </p>

        <div className="divide-y divide-[var(--card-border)] border border-[var(--card-border)] rounded-xl overflow-hidden bg-[var(--card)]">
          {ROWS.map((row) => (
            <div
              key={row.key}
              className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[var(--foreground)]">
                  {row.title}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">{row.subtitle}</p>
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                {STEP_OPTIONS.map((opt) => {
                  const isActive = draft[row.key] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, [row.key]: opt.value }))
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer border ${
                        isActive
                          ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                          : 'bg-[var(--input-bg)] text-[var(--foreground)] border-[var(--input-border)] hover:border-[var(--accent)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => setDraft(DEFAULT_CONFIG)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--foreground)] transition cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Défauts (10 ans / 20 ans)</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-[var(--card-border)] text-xs font-medium text-[var(--foreground)] hover:bg-[var(--card-hover)] transition cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-4 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold hover:opacity-90 transition cursor-pointer disabled:opacity-50"
            >
              {isSaving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
